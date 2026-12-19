// Ana banka ödemelerini sahte bir Monad düğümüyle dener; gerçek ağa çıkmaz, para harcanmaz.
// Önce: npm run build.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { keccak256, parseEther, parseTransaction } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

const PORT = 34520;
const HOST = `127.0.0.1:${PORT}`;
const hex = (n) => `0x${BigInt(n).toString(16)}`;

/** Sahte düğüm: balance ve mining dışarıdan değiştirilir. */
const chain = { balance: 0n, mining: true, mined: new Map(), seen: [] };
const methods = {
  eth_chainId: () => hex(10143),
  eth_blockNumber: () => hex(100),
  eth_gasPrice: () => hex(100_000_000_000n),
  eth_getBalance: () => hex(chain.balance),
  eth_getTransactionCount: () => hex(chain.mined.size),
  eth_sendRawTransaction: ([raw]) => {
    const tx = parseTransaction(raw);
    const hash = keccak256(raw);
    chain.seen.push(hash);
    if (chain.mined.has(hash)) throw new Error("already known");
    if (chain.mining) {
      if ((tx.nonce ?? 0) !== chain.mined.size) throw new Error("bad nonce");
      chain.mined.set(hash, tx);
    }
    return hash;
  },
  eth_getTransactionReceipt: ([hash]) => {
    const tx = chain.mined.get(hash);
    return tx ? { transactionHash: hash, status: "0x1", blockHash: hash, blockNumber: hex(99), transactionIndex: "0x0", from: tx.to, to: tx.to, cumulativeGasUsed: "0x5208", gasUsed: "0x5208", effectiveGasPrice: "0x1", contractAddress: null, logs: [], logsBloom: `0x${"0".repeat(512)}`, type: "0x0" } : null;
  },
};
const node = createServer(async (req, res) => {
  let body = "";
  for await (const part of req) body += part;
  const answer = ({ id, method, params }) => {
    try { return { jsonrpc: "2.0", id, result: methods[method](params) }; }
    catch (e) { return { jsonrpc: "2.0", id, error: { code: -32000, message: `${method}: ${e.message}` } }; }
  };
  const q = JSON.parse(body);
  res.setHeader("content-type", "application/json").end(JSON.stringify(Array.isArray(q) ? q.map(answer) : answer(q)));
});

async function until(check, ms = 25_000) {
  for (const end = Date.now() + ms; ; await new Promise((r) => setTimeout(r, 200))) {
    const value = await check();
    if (value) return value;
    if (Date.now() > end) throw new Error("Beklenen durum oluşmadı");
  }
}

function phone() {
  let cookie = "";
  async function api(path, init = {}) {
    const res = await fetch(`http://${HOST}${path}`, { ...init, headers: { ...init.headers, cookie } });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    return res.json();
  }
  const state = () => api("/api/state");
  return {
    state,
    post: (path, body) => api(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) }),
    cover: (venueId, bytes) => { const form = new FormData(); form.set("photo", new Blob([bytes]), "k.jpg"); return api(`/api/venues/${venueId}/cover`, { method: "POST", body: form }); },
    accounts: () => api("/api/accounts"),
    openBank: () => api("/api/accounts", { method: "POST" }),
    paid: (id) => until(async () => (await state()).submissions.find((s) => s.id === id)?.paidTx),
    addWallet: (address) => api("/api/session", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address }) }),
    wifi(venueId, wallet) {
      const form = new FormData();
      form.set("photo", new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), "wifi"]), "a.jpg");
      for (const [k, v] of Object.entries({ task: `${venueId}:wifi:`, ssid: "Ag", pass: "sifre", demo: "real", wallet })) form.set(k, v);
      return api("/api/submissions", { method: "POST", body: form });
    },
    async add(name, wallet, demo = "real", more = {}) {
      const form = new FormData();
      form.set("photo", new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), name]), "a.jpg");
      for (const [k, v] of Object.entries({ name, category: "cafe", lat: 38.7, lng: 35.4, demo, wallet, ...more })) form.set(k, String(v));
      const sent = await api("/api/submissions", { method: "POST", body: form });
      assert.equal(sent.stage, demo === "real" ? "approved" : "rejected");
      return sent.id;
    },
  };
}

test("ana banka", { timeout: 110_000 }, async (t) => {
  await new Promise((ok) => node.listen(0, "127.0.0.1", ok));
  const dir = mkdtempSync(join(tmpdir(), "geosnap-bank-"));
  const DATABASE_URL = pathToFileURL(join(dir, "test.db")).href;
  const start = async () => {
    const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], {
      env: { ...process.env, ANTHROPIC_API_KEY: "", GEMINI_API_KEY: "", VLM_MODE: "", DATABASE_AUTH_TOKEN: "", ALLOW_GUESTS: "1", MANUAL_APPROVE: "1", ALLOW_SAME_PHOTO: "", DEMO_MODE: "1", DATABASE_URL, MONAD_RPC_URL: `http://127.0.0.1:${node.address().port}` },
      stdio: ["ignore", "pipe", "ignore"],
    });
    await new Promise((ok, no) => {
      server.stdout.on("data", (d) => /Ready/.test(d) && ok());
      server.once("exit", () => no(new Error("Sunucu açılmadı, önce npm run build çalıştır")));
    });
    return () => new Promise((done) => { server.removeAllListeners("exit"); server.once("exit", done); server.kill("SIGKILL"); });
  };
  let stop = await start();
  t.after(async () => { await stop(); node.close(); rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); });

  const user = privateKeyToAccount(generatePrivateKey());
  const [ali, guest] = [phone(), phone()];
  await ali.state();
  assert.match((await ali.addWallet("0x12")).error, /geçersiz/);
  assert.equal((await ali.addWallet(user.address)).wallet, user.address);
  const { bank } = await ali.openBank();
  assert.equal((await ali.openBank()).bank, bank, "ikinci açılış ana hesabı değiştirmez");
  const total = () => [...chain.mined.values()].reduce((sum, tx) => sum + tx.value, 0n);

  await t.test("banka boşken bekler, MON gelince kendiliğinden öder", async () => {
    const id = await ali.add("Boş", user.address);
    await until(async () => (await ali.state()).bankEmpty);
    assert.equal(chain.seen.length, 0);
    chain.balance = parseEther("50");
    const tx = await ali.paid(id);
    assert.equal(chain.mined.get(tx).to.toLowerCase(), user.address.toLowerCase());
    assert.equal(total(), parseEther("0.05"));
    const state = await ali.state();
    assert.deepEqual([state.bank, state.bankEmpty], [bank, false]);
    const accounts = await ali.accounts();
    // Ayrı işlemde okunur: libSQL, Windows'ta dosyayı işlem bitene kadar bırakmaz ve klasör silinemez.
    const read = `const { createClient } = await import("@libsql/client"); const { rows } = await createClient({ url: process.argv[1] }).execute("SELECT private_key FROM bank"); console.log(JSON.stringify(rows.map((r) => ({ private_key: r.private_key }))));`;
    const rows = JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", read, DATABASE_URL], { encoding: "utf8" }));
    assert.ok(!JSON.stringify([state, accounts]).includes(String(rows[0].private_key).slice(2)), "anahtar tarayıcıya gitmez");
    assert.equal(accounts.payments[0].tx, tx);
    assert.deepEqual(accounts.users.map((u) => [u.wallet, u.paid]), [[user.address, "0.05"]]);
    assert.equal(accounts.businesses.find((b) => b.name === "Boş").paid, "0.05");
  });

  await t.test("aynı anda onaylanan ödüllerin her biri bir kez ödenir, doğrulanmamış cüzdana ödenmez", async () => {
    await guest.state();
    const unverified = await guest.add("Misafir", user.address);
    const ids = await Promise.all(["A", "B", "C"].map((n) => ali.add(n, user.address)));
    assert.equal(new Set(await Promise.all(ids.map((id) => ali.paid(id)))).size, 3);
    assert.equal(total(), parseEther("0.2"));
    assert.equal((await guest.state()).submissions.find((s) => s.id === unverified).paidTx, undefined);
  });

  await t.test("elle onay yalnızca gönderene açık, kayda geçer ve bir kez ödenir", async () => {
    const id = await ali.add("Ekran", user.address, "screen");
    const path = `/api/submissions/${id}/approve`;
    assert.ok((await guest.post(path)).error, "başkası onaylayamaz");
    assert.equal((await ali.post(path)).manual, true);
    assert.ok((await ali.post(path)).error, "ikinci onay geçmez");
    await ali.paid(id);
    assert.equal(total(), parseEther("0.25"));
    assert.equal((await ali.state()).venues.find((v) => v.name === "Ekran").shots.entrance.proof, "manual");
  });

  await t.test("puan indirime bir kez harcanır, kod yalnızca o mekanda bir kez geçer", async () => {
    const { venues, points } = await ali.state();
    const [shop, other] = [venues.find((v) => v.name === "A").id, venues.find((v) => v.name === "B").id];
    assert.equal(points, 50);
    assert.ok((await ali.post("/api/offers", { venueId: shop, title: "Bedava", cost: 0 })).error);
    assert.ok((await ali.post("/api/offers", { venueId: "yok", title: "Çay", cost: 5 })).error);
    const tea = await ali.post("/api/offers", { venueId: shop, title: "Çay", cost: 30 });
    const soup = await ali.post("/api/offers", { venueId: shop, title: "Çorba", cost: 30 });
    const tries = await Promise.all([tea, tea, soup, soup].map((o) => ali.post(`/api/offers/${o.id}/redeem`)));
    const codes = tries.flatMap((r) => r.code ?? []);
    assert.equal(codes.length, 1, "50 puan yalnızca bir 30 puanlık indirime yeter");
    assert.equal((await ali.state()).points, 20);
    assert.ok((await guest.post(`/api/venues/${other}/coupons`, { code: codes[0] })).error);
    assert.ok((await guest.post(`/api/venues/${shop}/coupons`, { code: codes[0].toLowerCase() })).title);
    assert.ok((await guest.post(`/api/venues/${shop}/coupons`, { code: codes[0] })).error);
    assert.equal((await ali.state()).coupons[0].used, true);
  });

  await t.test("ekleyenin yazdıkları kanıt bekler, bozuk saat alınmaz", async () => {
    await ali.add("Detay", user.address, "real", { hours: "09.00 – 18.30", about: "Sessiz", noise: "Sakin", seats: "24 kişilik", outlet1: "Pencere", outlet2: "Kolon" });
    const v = (await ali.state()).venues.find((x) => x.name === "Detay");
    assert.deepEqual([v.hours, v.about, v.traits.noise, v.traits.laptop], ["09.00 – 18.30", "Sessiz", { value: "Sakin", proof: null }, null]);
    assert.deepEqual(v.outlets, [{ n: 1, spot: "Pencere", proof: null }, { n: 2, spot: "Kolon", proof: null }]);
    await ali.add("Bozuk", user.address, "real", { hours: "dokuz" });
    assert.equal((await ali.state()).venues.find((x) => x.name === "Bozuk").hours, "");
  });

  await t.test("Wi-Fi yapay zekaya gitmez: elle onaylanmaz, iki ayrı cüzdan onaylayınca ödenir", async () => {
    const before = total();
    const sent = await ali.wifi("yokus", user.address);
    assert.deepEqual([sent.stage, sent.verdict.byPeople], ["peers", true]);
    const path = `/api/submissions/${sent.id}`;
    assert.ok((await ali.post(`${path}/approve`)).error, "elle onaylanamaz");
    assert.ok((await ali.post(`${path}/votes`, { yes: true })).error, "gönderen oy veremez");
    assert.ok((await guest.post(`${path}/votes`, { yes: true })).error, "cüzdansız oy verilmez");
    const voters = [phone(), phone()];
    for (const v of voters) {
      await v.state();
      await v.addWallet(privateKeyToAccount(generatePrivateKey()).address);
    }
    assert.equal((await voters[0].post(`${path}/votes`, { yes: true })).stage, "peers");
    assert.ok((await voters[0].post(`${path}/votes`, { yes: true })).error, "aynı kişi iki kez onaylayamaz");
    assert.equal((await voters[1].post(`${path}/votes`, { yes: true })).stage, "approved");
    await ali.paid(sent.id);
    assert.ok(total() >= before + parseEther("0.1"));
    assert.equal((await ali.state()).venues.find((v) => v.id === "yokus").wifi.proof, "peers");

    const samples = (await voters[0].state()).submissions.filter((s) => s.sample);
    assert.equal(samples.length, 8);
    const sample = samples.find((s) => s.target.type === "wifi");
    assert.equal((await voters[0].post(`/api/submissions/${sample.id}/votes`, { yes: true })).stage, "approved", "bir oyu hazır örnek");
    assert.equal((await ali.state()).venues.find((v) => v.id === sample.venueId).wifi.pass, "erciyes-3917");
  });

  await t.test("kapak görev fotoğrafından ayrıdır", async () => {
    const before = (await ali.state()).venues.find((v) => v.name === "A");
    assert.equal((await ali.state()).covers[before.id], undefined, "görev fotoğrafı kapak olmaz");
    assert.ok((await ali.cover(before.id, "metin")).error);
    const { cover } = await ali.cover(before.id, new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 7]));
    const after = await ali.state();
    assert.equal(after.covers[before.id], cover);
    assert.deepEqual(after.venues.find((v) => v.id === before.id).shots, before.shots);
  });

  await t.test("sunucu ödeme sırasında kapanırsa ikinci kez ödemez", async () => {
    await until(async () => (await ali.state()).submissions.every((s) => s.stage !== "approved" || s.paidTx));
    const paidBefore = total();
    chain.mining = false;
    const before = chain.seen.length;
    const id = await ali.add("Yarım", user.address);
    await until(() => chain.seen.length > before);
    await stop();
    chain.mining = true;
    stop = await start();
    await ali.paid(id);
    assert.equal(new Set(chain.seen.slice(before)).size, 1, "aynı imzalı işlem yeniden yayınlanır");
    assert.equal(total() - paidBefore, parseEther("0.05"));
  });
});
