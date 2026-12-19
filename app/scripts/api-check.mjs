// Derlenmiş uygulamayı geçici bir veritabanıyla açıp ayrı oyuncularla dener.
// Önce: npm run build. Yapay zeka çağrılmaz, para harcanmaz.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

const PORT = 34519;
const BASE = `http://127.0.0.1:${PORT}`;

async function start(env) {
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], {
    env: { ...process.env, ANTHROPIC_API_KEY: "", GEMINI_API_KEY: "", BRAVE_SEARCH_API_KEY: "", VLM_MODE: "", DATABASE_AUTH_TOKEN: "", ALLOW_GUESTS: "", AI_APPROVES: "", MANUAL_APPROVE: "", ALLOW_SAME_PHOTO: "", DEMO_MODE: "1", ...env },
    stdio: ["ignore", "pipe", "inherit"],
  });
  await new Promise((ok, no) => {
    server.stdout.on("data", (d) => /Ready/.test(d) && ok());
    server.once("exit", () => no(new Error("Sunucu açılmadı, önce npm run build çalıştır")));
  });
  return () => new Promise((done) => { server.removeAllListeners("exit"); server.once("exit", done); server.kill(); });
}

/** Kendi çerezi olan bir telefon */
function phone() {
  let cookie = "";
  async function api(path, init = {}) {
    const res = await fetch(BASE + path, { ...init, headers: { ...init.headers, cookie } });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    return { status: res.status, body: await res.json() };
  }
  const post = (path, body) => api(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return {
    state: async () => (await api("/api/state")).body,
    vote: (id, yes, more) => post(`/api/submissions/${id}/votes`, { yes, ...more }),
    paid: (id, tx) => post(`/api/submissions/${id}/paid`, { tx }),
    logout: () => api("/api/session", { method: "DELETE" }),
    link: (body) => post("/api/session", body),
    send(fields, seed) {
      const form = new FormData();
      form.set("photo", new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), `foto ${seed}`]), "a.jpg");
      for (const [k, v] of Object.entries(fields)) form.set(k, String(v));
      return api("/api/submissions", { method: "POST", body: form });
    },
  };
}

const message = (address, nonce, host = `127.0.0.1:${PORT}`) =>
  `GeoSnap girişi\n\nBu imza yalnızca cüzdanın senin olduğunu kanıtlar, ücreti yoktur.\n\nSite: ${host}\nCüzdan: ${address}\nKod: ${nonce}`;

test("ortak oyun", { timeout: 120_000 }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "geosnap-"));
  const DATABASE_URL = pathToFileURL(join(dir, "test.db")).href;
  let stop = await start({ DATABASE_URL });
  t.after(async () => { await stop(); rmSync(dir, { recursive: true, force: true }); });

  const [ali, ayse, can] = [phone(), phone(), phone()];
  for (const p of [ali, ayse, can]) assert.equal((await p.state()).canPlay, true);
  let id;

  await t.test("iki ayrı kişi onaylayınca herkes görür", async () => {
    const wifi = { task: "yokus:wifi:", ssid: "Yokus", pass: "kahve", demo: "unknown" };
    assert.equal((await ali.send({ ...wifi, pass: "" }, "a")).status, 400);
    const sent = await ali.send(wifi, "a");
    assert.equal(sent.status, 201);
    assert.equal(sent.body.stage, "peers");
    id = sent.body.id;
    assert.equal((await ayse.state()).submissions.find((s) => s.id === id).mine, false);
    assert.equal((await ayse.send(wifi, "b")).status, 409, "görev oylamadayken ikinci gönderim");
    assert.equal((await ayse.send({ task: "kiyi:outlet:4", demo: "real" }, "a")).status, 409, "aynı fotoğraf");

    assert.equal((await ali.vote(id, true)).status, 403, "kendi kanıtı");
    assert.equal((await ayse.vote(id, true)).body.stage, "peers");
    assert.equal((await ayse.vote(id, true)).status, 409, "ikinci oy");
    assert.equal((await can.vote(id, true)).body.stage, "approved");

    const seen = await can.state();
    assert.equal(seen.venues.find((v) => v.id === "yokus").wifi.pass, "kahve");
    assert.equal((await ali.state()).scores.yokus.me, 20);
    assert.equal(seen.scores.yokus.me, undefined);
  });

  await t.test("aynı anda gelen gönderimlerden yalnızca biri geçer", async () => {
    const all = await Promise.all([ali, ayse, can].map((p, i) => p.send({ task: "kiyi:outlet:4", demo: "unknown" }, `yaris${i}`)));
    assert.deepEqual(all.map((r) => r.status).sort(), [201, 409, 409]);
  });

  await t.test("ret, yeni mekan ve sahte ödül", async () => {
    assert.equal((await ali.send({ task: "firin:shot:menu", demo: "screen" }, "c")).body.stage, "rejected");
    const venue = { name: "Yeni Kafe", street: "Moda", category: "cafe", lat: 40.98, lng: 29.02, demo: "real", reward: "999", points: 999 };
    const added = await ali.send(venue, "d");
    assert.equal(added.body.stage, "approved");
    assert.equal(added.body.reward, "0.05");
    assert.equal(added.body.wallet, undefined, "cüzdansız gönderim");
    assert.equal((await ali.paid(added.body.id, `0x${"1".repeat(64)}`)).status, 409, "cüzdansız kanıt ödenmez");
    assert.equal((await ali.paid(added.body.id, "0x12")).status, 400);
    const to = privateKeyToAccount(generatePrivateKey()).address;
    const owned = await ali.send({ ...venue, name: "Cüzdanlı", wallet: to }, "w");
    assert.equal(owned.body.wallet, to);
    assert.ok((await ayse.state()).venues.some((v) => v.name === "Yeni Kafe"));
    assert.equal((await ali.send({ ...venue, category: "constructor" }, "e")).status, 409);
  });

  await t.test("yapay zeka ve demo kapalıyken hiçbir fotoğraf kendiliğinden onaylanmaz", async () => {
    await stop();
    stop = await start({ DATABASE_URL, DEMO_MODE: "" });
    const sent = await ali.send({ name: "Hizmet", street: "İstasyon", category: "restaurant", lat: 38.72, lng: 35.48, demo: "real" }, "g");
    assert.equal(sent.body.stage, "peers");
    assert.equal(sent.body.verdict.checked, false);
    assert.equal((await ali.vote(sent.body.id, true, { demo: true })).status, 403);
    await stop();
    stop = await start({ DATABASE_URL });
  });

  await t.test("ALLOW_SAME_PHOTO açıkken aynı fotoğraf yeniden gönderilir", async () => {
    const venue = (name) => ({ name, street: "Sümer", category: "cafe", lat: 38.73, lng: 35.47, demo: "screen" });
    assert.equal((await ali.send(venue("Fabrika"), "g")).status, 409, "ayar kapalıyken");
    await stop();
    stop = await start({ DATABASE_URL, ALLOW_SAME_PHOTO: "1" });
    for (const name of ["Fabrika", "Fabrika 2"]) {
      const sent = await ali.send(venue(name), "g");
      assert.equal(sent.status, 201);
      assert.equal((await fetch(BASE + sent.body.photo)).status, 200);
    }
    await stop();
    stop = await start({ DATABASE_URL });
  });

  const account = privateKeyToAccount(generatePrivateKey());
  await t.test("cüzdan yalnızca sahibinin imzasıyla bağlanır", async () => {
    const { nonce } = await ali.state();
    const thief = privateKeyToAccount(generatePrivateKey());
    const address = account.address;
    assert.equal((await ali.link({ address })).status, 400, "açık olmayan sunucuda imzasız geçmez");
    assert.equal((await ali.link({ address, signature: await thief.signMessage({ message: message(address, nonce) }) })).status, 401);
    assert.equal((await ali.link({ address, signature: await account.signMessage({ message: message(address, nonce, "sahte.site") }) })).status, 401);
    const signature = await account.signMessage({ message: message(address, nonce) });
    assert.equal((await ali.link({ address, signature })).status, 200);
    assert.equal((await ayse.link({ address, signature })).status, 401, "imza başka oturumda geçmez");
    const after = await ali.state();
    assert.equal(after.wallet, address);
    assert.equal(after.scores.yokus.me, 20, "misafirken kazanılan puan taşınır");
  });

  await t.test("yeniden başlatınca veri kalır, yapay zeka açıkken cüzdan şart", async () => {
    await stop();
    stop = await start({ DATABASE_URL, VLM_MODE: "live" });
    const guest = await ayse.state();
    assert.ok(guest.venues.some((v) => v.name === "Yeni Kafe"));
    assert.equal(guest.canPlay, false);
    const open = guest.submissions.find((s) => s.stage === "peers").id;
    assert.equal((await ayse.vote(open, true)).status, 401);
    assert.equal((await ayse.send({ task: "rihtim:shot:workspace" }, "f")).status, 401);
    const mine = (await ali.state()).submissions;
    assert.equal((await ali.state()).canPlay, true);
    assert.equal((await ali.vote((mine.find((s) => s.mine && s.stage === "peers") ?? { id: open }).id, true, { demo: true })).status, 403, "demo oyu kapalı");
    await ali.logout();
    assert.equal((await ali.state()).canPlay, false);
  });
});
