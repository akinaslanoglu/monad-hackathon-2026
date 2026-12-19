import "server-only";

import { type Client, LibsqlError, type Row, createClient } from "@libsql/client";
import { mkdirSync } from "node:fs";
import { SEED_SUBMISSIONS, type Stored, type SubmissionData } from "./game";
import { targetKey } from "./venues";
import { PEERS_NEEDED, type Stage } from "./verify";

// Yerelde dosya, yayında Turso gibi uzak bir libSQL adresi: DATABASE_URL + DATABASE_AUTH_TOKEN.
const URL = process.env.DATABASE_URL || "file:data/geosnap.db";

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
  `CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, player TEXT NOT NULL, nonce TEXT NOT NULL, created_at INTEGER NOT NULL)`,
];

let ready: Promise<Client> | undefined;

async function open(): Promise<Client> {
  if (URL === "file:data/geosnap.db") mkdirSync("data", { recursive: true });
  const client = createClient({ url: URL, authToken: process.env.DATABASE_AUTH_TOKEN });
  await client.batch(SCHEMA, "write");
  await client.batch(
    SEED_SUBMISSIONS.flatMap((s, i) => [
      {
        sql: "INSERT OR IGNORE INTO submissions (id, task_key, player, stage, data, created_at) VALUES (?, ?, ?, 'peers', ?, 0)",
        args: [i + 1, targetKey(s.data.venueId, s.data.target), s.player, JSON.stringify(s.data)],
      },
      ...Array.from({ length: s.yes }, (_, n) => ({
        sql: "INSERT OR IGNORE INTO votes (submission_id, voter, yes) VALUES (?, ?, 1)",
        args: [i + 1, `seed:${n}`],
      })),
    ]),
    "write",
  );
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
  // Misafirken gönderilenler cüzdana geçer.
  if (s.player.startsWith("guest:") && !player.startsWith("guest:")) {
    await client.execute({ sql: "UPDATE submissions SET player = ? WHERE player = ?", args: [player, s.player] });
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

export async function getPhoto(hash: string): Promise<{ type: string; bytes: ArrayBuffer } | null> {
  const { rows } = await (await db()).execute({ sql: "SELECT type, bytes FROM photos WHERE hash = ?", args: [hash] });
  return rows[0] ? { type: String(rows[0].type), bytes: rows[0].bytes as ArrayBuffer } : null;
}
