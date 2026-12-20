import "server-only";

import { type Client, LibsqlError, type Row, createClient } from "@libsql/client";
import { randomInt } from "node:crypto";
import { mkdirSync } from "node:fs";
import type { Address, Hash, Hex } from "viem";
import { type Coupon, type Offer, SEED_OFFERS, SEED_SUBMISSIONS, type Stored, type SubmissionData } from "./game";
import { targetKey } from "./venues";
import { PEERS_NEEDED, type Stage } from "./verify";

// Yerelde dosya, yayında Turso gibi uzak bir libSQL adresi: DATABASE_URL + DATABASE_AUTH_TOKEN. Vercel'in Turso bağlantısı TURSO_ önekini kullanır.
const URL = process.env.DATABASE_URL || process.env.TURSO_DATABASE_URL || "file:data/geosnap.db";

const HOUR = 3_600_000;
/** Yapay zeka kredisini korur */
const MAX_PER_PLAYER_HOUR = 20;
const MAX_TOTAL_HOUR = 200;
/** Sunucu inceleme sırasında kapanırsa görev bu süre sonunda yeniden açılır */
const STALE_CHECK = 5 * 60_000;

const SCHEMA = [
  // Bir görevin aynı anda tek gönderimi olabilir ve bir kez onaylanır: kuralı dizin korur.
  `CREATE TABLE IF NOT EXISTS submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_key TEXT NOT NULL,
    player TEXT NOT NULL,
    stage TEXT NOT NULL CHECK (stage IN ('checking', 'peers', 'approved', 'rejected')),
    data TEXT NOT NULL,
    photo_hash TEXT UNIQUE,
    created_at INTEGER NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS one_open_per_task ON submissions (task_key) WHERE stage <> 'rejected'`,
  `CREATE TABLE IF NOT EXISTS photos (hash TEXT PRIMARY KEY, type TEXT NOT NULL, bytes BLOB NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS votes (
    submission_id INTEGER NOT NULL REFERENCES submissions (id),
    voter TEXT NOT NULL,
    yes INTEGER NOT NULL,
    PRIMARY KEY (submission_id, voter)
  )`,
  // Ana bankanın imzaladığı ama henüz kesinleşmemiş ödemeler
  `CREATE TABLE IF NOT EXISTS payouts (submission_id INTEGER PRIMARY KEY, tx TEXT NOT NULL, raw TEXT NOT NULL, nonce INTEGER NOT NULL, signed_at INTEGER NOT NULL)`,
  // Ödülleri ödeyen ana hesap. Tek satırdır; anahtar yalnızca test MON içindir.
  `CREATE TABLE IF NOT EXISTS bank (id INTEGER PRIMARY KEY CHECK (id = 1), address TEXT NOT NULL, private_key TEXT NOT NULL, created_at INTEGER NOT NULL)`,
  // Kapak görselleri, görev fotoğraflarından ayrıdır
  `CREATE TABLE IF NOT EXISTS covers (venue_id TEXT PRIMARY KEY, photo_hash TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS offers (id TEXT PRIMARY KEY, venue_id TEXT NOT NULL, title TEXT NOT NULL, cost INTEGER NOT NULL CHECK (cost > 0), created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS coupons (code TEXT PRIMARY KEY, offer_id TEXT NOT NULL, player TEXT NOT NULL, cost INTEGER NOT NULL, created_at INTEGER NOT NULL, used_at INTEGER)`,
  // Aynı indirimin kullanılmamış tek kodu olur: çift tıklama iki kez puan harcatmaz.
  `CREATE UNIQUE INDEX IF NOT EXISTS one_open_coupon ON coupons (offer_id, player) WHERE used_at IS NULL`,
  `CREATE TABLE IF NOT EXISTS users (wallet TEXT PRIMARY KEY, created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, player TEXT NOT NULL, nonce TEXT NOT NULL, created_at INTEGER NOT NULL)`,
];

let ready: Promise<Client> | undefined;

async function open(): Promise<Client> {
  if (URL === "file:data/geosnap.db") mkdirSync("data", { recursive: true });
  const client = createClient({ url: URL, authToken: process.env.DATABASE_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN });
  await client.batch(SCHEMA, "write");
  await client.batch(
    SEED_SUBMISSIONS.flatMap((s, i) => {
      // İlk iki örnekten sonra gelenler eksi numara alır: kullanıcıların gönderimleriyle çakışmaz.
      const id = i < 2 ? i + 1 : 1 - i;
      return [{
        sql: "INSERT OR IGNORE INTO submissions (id, task_key, player, stage, data, created_at) VALUES (?, ?, ?, 'peers', ?, 0)",
        args: [id, targetKey(s.data.venueId, s.data.target), s.player, JSON.stringify(s.data)],
      },
      // Görev doluysa örnek yazılmaz, oyu da yazılmaz.
      ...Array.from({ length: s.yes }, (_, n) => ({
        sql: "INSERT OR IGNORE INTO votes (submission_id, voter, yes) SELECT id, ?, 1 FROM submissions WHERE id = ?",
        args: [`seed:${n}`, id],
      }))];
    }),
    "write",
  );
  await client.batch(
    SEED_OFFERS.map((o) => ({ sql: "INSERT OR IGNORE INTO offers (id, venue_id, title, cost, created_at) VALUES (?, ?, ?, ?, 0)", args: [o.id, o.venueId, o.title, o.cost] })),
    "write",
  );
  // Tablo eklenmeden önce cüzdanını doğrulamış olanlar
  await client.execute(`INSERT OR IGNORE INTO users (wallet, created_at)
    SELECT player, MIN(created_at) FROM (SELECT player, created_at FROM sessions UNION ALL SELECT player, created_at FROM submissions)
    WHERE player LIKE '0x%' AND length(player) = 42 GROUP BY player`);
  return client;
}

const db = () =>
  (ready ??= open().catch((e) => {
    ready = undefined; // geçici bağlantı hatası kalıcı olmasın
    throw e;
  }));

// ─────────────────────────── Oturumlar ───────────────────────────

export type Session = { tokenHash: string; player: string; nonce: string };

export async function findSession(tokenHash: string): Promise<Session | null> {
  const { rows } = await (await db()).execute({ sql: "SELECT player, nonce FROM sessions WHERE token_hash = ?", args: [tokenHash] });
  return rows[0] ? { tokenHash, player: String(rows[0].player), nonce: String(rows[0].nonce) } : null;
}

export async function addSession(s: Session): Promise<void> {
  await (await db()).execute({ sql: "INSERT INTO sessions (token_hash, player, nonce, created_at) VALUES (?, ?, ?, ?)", args: [s.tokenHash, s.player, s.nonce, Date.now()] });
}

/** Kod yalnızca bir kez geçer: eşleşmezse hiçbir şey değişmez. */
export async function changePlayer(s: Session, player: string, nextNonce: string): Promise<boolean> {
  const client = await db();
  const r = await client.execute({
    sql: "UPDATE sessions SET player = ?, nonce = ? WHERE token_hash = ? AND nonce = ?",
    args: [player, nextNonce, s.tokenHash, s.nonce],
  });
  if (r.rowsAffected === 0) return false;
  if (player.startsWith("0x")) await client.execute({ sql: "INSERT OR IGNORE INTO users (wallet, created_at) VALUES (?, ?)", args: [player, Date.now()] });
  // Misafirken gönderilenler cüzdana geçer.
  if (s.player.startsWith("guest:") && !player.startsWith("guest:")) {
    await client.batch([
      { sql: "UPDATE submissions SET player = ? WHERE player = ?", args: [player, s.player] },
      // Cüzdanda aynı indirimin açık kodu varsa misafirinki olduğu yerde kalır.
      { sql: "UPDATE OR IGNORE coupons SET player = ? WHERE player = ?", args: [player, s.player] },
    ], "write");
  }
  return true;
}

// ─────────────────────────── Gönderimler ───────────────────────────

const COLUMNS = `s.id, s.player, s.stage, s.data, s.photo_hash,
  (SELECT COUNT(*) FROM votes v WHERE v.submission_id = s.id AND v.yes = 1) AS yes,
  (SELECT COUNT(*) FROM votes v WHERE v.submission_id = s.id AND v.yes = 0) AS no,
  EXISTS (SELECT 1 FROM votes v WHERE v.submission_id = s.id AND v.voter = ?) AS voted`;

const toStored = (r: Row): Stored => ({
  ...(JSON.parse(String(r.data)) as SubmissionData),
  id: Number(r.id),
  player: String(r.player),
  stage: r.stage as Stage,
  photo: r.photo_hash ? `/api/photos/${r.photo_hash}` : undefined,
  yes: Number(r.yes),
  no: Number(r.no),
  voted: Boolean(r.voted),
});

export async function listSubmissions(player: string): Promise<Stored[]> {
  const { rows } = await (await db()).execute({ sql: `SELECT ${COLUMNS} FROM submissions s WHERE s.stage <> 'checking' ORDER BY s.id`, args: [player] });
  return rows.map(toStored);
}

export async function getSubmission(id: number, player: string): Promise<Stored | null> {
  const { rows } = await (await db()).execute({ sql: `SELECT ${COLUMNS} FROM submissions s WHERE s.id = ? AND s.stage <> 'checking'`, args: [player, id] });
  return rows[0] ? toStored(rows[0]) : null;
}

export async function busyKeys(): Promise<string[]> {
  const { rows } = await (await db()).execute({
    sql: "SELECT task_key FROM submissions WHERE stage = 'peers' OR (stage = 'checking' AND created_at > ?)",
    args: [Date.now() - STALE_CHECK],
  });
  return rows.map((r) => String(r.task_key));
}

export type Reserved = { id: number } | { refused: "player-limit" | "total-limit" | "same-photo" | "taken" };

/** Yapay zekayı çağırmadan önce görevi ayırır: aynı göreve iki inceleme başlamaz. */
export async function reserve(taskKey: string, player: string, photoHash: string): Promise<Reserved> {
  const client = await db();
  const now = Date.now();
  await client.execute({ sql: "DELETE FROM submissions WHERE stage = 'checking' AND created_at <= ?", args: [now - STALE_CHECK] });
  const { rows } = await client.execute({
    sql: `SELECT COUNT(*) AS total, COALESCE(SUM(player = ?), 0) AS mine,
      EXISTS (SELECT 1 FROM submissions WHERE photo_hash = ?) AS same FROM submissions WHERE created_at > ?`,
    args: [player, photoHash, now - HOUR],
  });
  if (rows[0].same) return { refused: "same-photo" };
  if (Number(rows[0].mine) >= MAX_PER_PLAYER_HOUR) return { refused: "player-limit" };
  if (Number(rows[0].total) >= MAX_TOTAL_HOUR) return { refused: "total-limit" };
  try {
    const r = await client.execute({
      sql: "INSERT INTO submissions (task_key, player, stage, data, photo_hash, created_at) VALUES (?, ?, 'checking', '{}', ?, ?)",
      args: [taskKey, player, photoHash, now],
    });
    return { id: Number(r.lastInsertRowid) };
  } catch (e) {
    if (e instanceof LibsqlError && e.code.startsWith("SQLITE_CONSTRAINT")) return { refused: "taken" };
    throw e;
  }
}

export async function finish(id: number, stage: Stage, data: SubmissionData, photo: { hash: string; type: string; bytes: Uint8Array }): Promise<void> {
  await (await db()).batch(
    [
      { sql: "INSERT OR IGNORE INTO photos (hash, type, bytes) VALUES (?, ?, ?)", args: [photo.hash, photo.type, photo.bytes] },
      { sql: "UPDATE submissions SET stage = ?, data = ? WHERE id = ? AND stage = 'checking'", args: [stage, JSON.stringify(data), id] },
    ],
    "write",
  );
}

/** İnceleme tamamlanamadı: görev yeniden açılır. */
export async function release(id: number): Promise<void> {
  await (await db()).execute({ sql: "DELETE FROM submissions WHERE id = ? AND stage = 'checking'", args: [id] });
}

/** Oy ve karar tek işlemde yazılır. false: oylama kapalı, kendi kanıtı ya da ikinci oy. */
export async function castVote(id: number, voter: string, yes: boolean): Promise<boolean> {
  const count = (v: 0 | 1) => `(SELECT COUNT(*) FROM votes WHERE submission_id = submissions.id AND yes = ${v}) >= ${PEERS_NEEDED}`;
  const [inserted] = await (await db()).batch(
    [
      {
        sql: `INSERT OR IGNORE INTO votes (submission_id, voter, yes)
          SELECT id, ?, ? FROM submissions WHERE id = ? AND stage = 'peers' AND player <> ?`,
        args: [voter, yes ? 1 : 0, id, voter],
      },
      {
        sql: `UPDATE submissions SET stage = CASE WHEN ${count(1)} THEN 'approved' WHEN ${count(0)} THEN 'rejected' ELSE stage END
          WHERE id = ? AND stage = 'peers'`,
        args: [id],
      },
    ],
    "write",
  );
  return inserted.rowsAffected > 0;
}

/** Sunum onayı. false: gönderim bu oyuncunun değil, zaten onaylı ya da görev başka fotoğrafla dolu. */
export async function approveByHand(id: number, player: string): Promise<boolean> {
  const r = await (await db()).execute({
    sql: `UPDATE OR IGNORE submissions SET stage = 'approved', data = json_set(data, '$.manual', json('true'))
      WHERE id = ? AND player = ? AND stage IN ('peers', 'rejected') AND json_extract(data, '$.target.type') <> 'wifi'`,
    args: [id, player],
  });
  return r.rowsAffected > 0;
}

/** false: ödül zaten ödenmiş ya da aynı işlem başka bir ödülde kullanılmış. */
export async function recordPayment(id: number, tx: string): Promise<boolean> {
  const r = await (await db()).execute({
    sql: `UPDATE submissions SET data = json_set(data, '$.paidTx', ?)
      WHERE id = ? AND stage = 'approved' AND json_extract(data, '$.paidTx') IS NULL
        AND NOT EXISTS (SELECT 1 FROM submissions o WHERE json_extract(o.data, '$.paidTx') = ?)`,
    args: [tx.toLowerCase(), id, tx.toLowerCase()],
  });
  return r.rowsAffected > 0;
}

export type Bank = { address: Address; key: Hex };

export async function getBank(): Promise<Bank | null> {
  const { rows } = await (await db()).execute("SELECT address, private_key FROM bank");
  return rows[0] ? { address: rows[0].address as Address, key: rows[0].private_key as Hex } : null;
}

/** Ana hesap zaten varsa ona dokunmaz. */
export async function createBank(address: string, key: Hex): Promise<void> {
  await (await db()).execute({
    sql: "INSERT OR IGNORE INTO bank (id, address, private_key, created_at) VALUES (1, ?, ?, ?)",
    args: [address, key, Date.now()],
  });
}

export async function listUsers(): Promise<string[]> {
  const { rows } = await (await db()).execute("SELECT wallet FROM users ORDER BY created_at");
  return rows.map((r) => String(r.wallet));
}

export type Due = { id: number; to: Address; reward: string; raw: Hex | null; tx: Hash | null; nonce: number; signedAt: number };

/** Ödenecek ödüller. Yalnızca gönderirken bildirilen ve imzayla doğrulanan cüzdana ödenir. */
export async function duePayouts(): Promise<Due[]> {
  const { rows } = await (await db()).execute(`SELECT s.id, s.player, json_extract(s.data, '$.reward') AS reward, p.raw, p.tx, p.nonce, p.signed_at
    FROM submissions s LEFT JOIN payouts p ON p.submission_id = s.id
    WHERE s.stage = 'approved' AND json_extract(s.data, '$.paidTx') IS NULL
      AND lower(json_extract(s.data, '$.wallet')) = lower(s.player) ORDER BY s.id`);
  return rows.map((r) => ({
    id: Number(r.id), to: r.player as Address, reward: String(r.reward),
    raw: r.raw as Hex | null, tx: r.tx as Hash | null, nonce: Number(r.nonce ?? 0), signedAt: Number(r.signed_at ?? 0),
  }));
}

/** false: bu ödül için zaten imzalı bir ödeme var. */
export async function savePayout(id: number, p: { raw: Hex; tx: Hash; nonce: number }): Promise<boolean> {
  const r = await (await db()).execute({
    sql: "INSERT OR IGNORE INTO payouts (submission_id, tx, raw, nonce, signed_at) VALUES (?, ?, ?, ?, ?)",
    args: [id, p.tx, p.raw, p.nonce, Date.now()],
  });
  return r.rowsAffected > 0;
}

export async function dropPayout(id: number, tx: Hash): Promise<void> {
  await (await db()).execute({ sql: "DELETE FROM payouts WHERE submission_id = ? AND tx = ?", args: [id, tx] });
}

// ─────────────────────────── Kapaklar ve indirimler ───────────────────────────

export async function listCovers(): Promise<Record<string, string>> {
  const { rows } = await (await db()).execute("SELECT venue_id, photo_hash FROM covers");
  return Object.fromEntries(rows.map((r) => [String(r.venue_id), `/api/photos/${r.photo_hash}`]));
}

export async function setCover(venueId: string, photo: { hash: string; type: string; bytes: Uint8Array }): Promise<void> {
  await (await db()).batch(
    [
      { sql: "INSERT OR IGNORE INTO photos (hash, type, bytes) VALUES (?, ?, ?)", args: [photo.hash, photo.type, photo.bytes] },
      { sql: "INSERT INTO covers (venue_id, photo_hash) VALUES (?, ?) ON CONFLICT (venue_id) DO UPDATE SET photo_hash = excluded.photo_hash", args: [venueId, photo.hash] },
    ],
    "write",
  );
}

export async function listOffers(): Promise<Offer[]> {
  const { rows } = await (await db()).execute("SELECT id, venue_id, title, cost FROM offers ORDER BY cost, created_at");
  return rows.map((r) => ({ id: String(r.id), venueId: String(r.venue_id), title: String(r.title), cost: Number(r.cost) }));
}

export async function addOffer(o: Offer): Promise<void> {
  await (await db()).execute({ sql: "INSERT INTO offers (id, venue_id, title, cost, created_at) VALUES (?, ?, ?, ?, ?)", args: [o.id, o.venueId, o.title, o.cost, Date.now()] });
}

/** Onaylanan fotoğrafların puanından harcananlar düşülür. */
const BALANCE = `((SELECT COALESCE(SUM(json_extract(data, '$.points')), 0) FROM submissions WHERE player = ? AND stage = 'approved')
  - (SELECT COALESCE(SUM(cost), 0) FROM coupons WHERE player = ?))`;

export async function pointsOf(player: string): Promise<number> {
  const { rows } = await (await db()).execute({ sql: `SELECT ${BALANCE} AS points`, args: [player, player] });
  return Number(rows[0].points);
}

export async function listCoupons(player: string): Promise<Coupon[]> {
  const { rows } = await (await db()).execute({
    sql: "SELECT c.code, c.offer_id, c.used_at, o.venue_id, o.title FROM coupons c JOIN offers o ON o.id = c.offer_id WHERE c.player = ? ORDER BY c.created_at DESC",
    args: [player],
  });
  return rows.map((r) => ({ code: String(r.code), offerId: String(r.offer_id), venueId: String(r.venue_id), title: String(r.title), used: r.used_at !== null }));
}

// Kasada karışan harf ve rakamlar yok: 0/O, 1/I/L
const CODE_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Puan yetiyorsa harcar ve kod verir; denetim ve harcama tek işlemdir. */
export async function redeem(offerId: string, player: string): Promise<{ code: string } | "missing" | "points" | "open"> {
  const client = await db();
  const code = Array.from({ length: 6 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join("");
  const r = await client.execute({
    sql: `INSERT OR IGNORE INTO coupons (code, offer_id, player, cost, created_at)
      SELECT ?, id, ?, cost, ? FROM offers WHERE id = ? AND ${BALANCE} >= cost`,
    args: [code, player, Date.now(), offerId, player, player],
  });
  if (r.rowsAffected > 0) return { code };
  const { rows } = await client.execute({
    sql: "SELECT EXISTS (SELECT 1 FROM coupons WHERE offer_id = offers.id AND player = ? AND used_at IS NULL) AS open FROM offers WHERE id = ?",
    args: [player, offerId],
  });
  return !rows[0] ? "missing" : rows[0].open ? "open" : "points";
}

/** Kod bu mekana aitse ve ilk kez geçiyorsa indirimin adını döner. */
export async function spendCoupon(venueId: string, code: string): Promise<string | null> {
  const { rows } = await (await db()).execute({
    sql: `UPDATE coupons SET used_at = ? WHERE code = ? AND used_at IS NULL AND offer_id IN (SELECT id FROM offers WHERE venue_id = ?)
      RETURNING (SELECT title FROM offers WHERE id = offer_id) AS title`,
    args: [Date.now(), code, venueId],
  });
  return rows[0] ? String(rows[0].title) : null;
}

export async function getPhoto(hash: string): Promise<{ type: string; bytes: ArrayBuffer } | null> {
  const { rows } = await (await db()).execute({ sql: "SELECT type, bytes FROM photos WHERE hash = ?", args: [hash] });
  return rows[0] ? { type: String(rows[0].type), bytes: rows[0].bytes as ArrayBuffer } : null;
}
