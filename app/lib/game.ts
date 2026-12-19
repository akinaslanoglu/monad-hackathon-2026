import { type SceneKind, type Target, type Task, type Venue, VENUES, openTasks, targetKey } from "./venues";
import { PEERS_NEEDED, type Stage, type Verdict } from "./verify";

// Sunucu ve arayüzün ortak oyun kuralları. Veritabanına ya da tarayıcıya dokunmaz.

/** Kanıtla birlikte girilen bilgi */
export type Claim = { ssid?: string; pass?: string; text?: string };

/** Gönderimin değişmeyen kısmı */
export type SubmissionData = {
  venueId: string;
  venueName: string;
  /** Haritaya eklenmek istenen mekan; onaylanınca listeye girer */
  newVenue?: Venue;
  target: Target;
  title: string;
  reward: string;
  points: number;
  scene?: SceneKind;
  claim: Claim;
  verdict: Verdict;
  /** Ödülün gideceği cüzdan; gönderirken bağlı değilse yoktur */
  wallet?: `0x${string}`;
  /** Ödülün Monad işlemi; sunucu zincirden doğrulamadan yazmaz */
  paidTx?: `0x${string}`;
};

/** Veritabanındaki gönderim */
export type Stored = SubmissionData & {
  id: number;
  /** Cüzdan adresi ya da "guest:…" */
  player: string;
  stage: Stage;
  photo?: string;
  yes: number;
  no: number;
  voted: boolean;
};

/** Gönderimin, bakan oyuncuya gösterilen hali */
export type Submission = Omit<Stored, "player"> & { by: string; mine: boolean };

/** mekan => oyuncu => puan. "me" bakan oyuncudur. */
export type Scores = Record<string, Record<string, number>>;

export type GameState = {
  venues: Venue[];
  submissions: Submission[];
  scores: Scores;
  /** İncelemede ya da oylamada olan görevlerin anahtarları */
  busy: string[];
  /** Sunucuda yapay zeka açık mı? Kapalıysa kararı iki kişi verir. */
  live: boolean;
  /** Sonucun ekrandan seçildiği sunum modu */
  demo: boolean;
  /** Bu oturumun doğrulanmış cüzdanı */
  wallet: string | null;
  /** Bu oturum fotoğraf gönderip oy verebilir mi? */
  canPlay: boolean;
  /** Cüzdan doğrulamasında imzalanacak tek kullanımlık kod */
  nonce: string;
};

const seed = (venueId: string, target: Target, player: string, yes: number, scene: SceneKind) => {
  const venue = VENUES.find((v) => v.id === venueId)!;
  const { title, reward, points } = openTasks(venue).find((t) => targetKey(venueId, t.target) === targetKey(venueId, target))!;
  const verdict = { constraint: 93, place: 92, truth: 90, webRefs: venue.webRefs, score: 91 };
  const data: SubmissionData = { venueId, venueName: venue.name, target, title, reward, points, scene, claim: {}, verdict };
  return { player, yes, data };
};

/** Boş veritabanına yazılan örnek gönderimler */
export const SEED_SUBMISSIONS = [
  seed("mola", { type: "outlet", n: 3 }, "0x4f1c…a20e", 1, "window"),
  seed("yokus", { type: "outlet", n: 2 }, "0x91bd…7c34", 0, "window"),
];

const SEED_SCORES: Scores = {
  defter: { "0x4f1c…a20e": 9 },
  rihtim: { "0x91bd…7c34": 4 },
  mola: { "0x4f1c…a20e": 6, "0x91bd…7c34": 2 },
};

function nameOf(player: string): string {
  if (player.startsWith("guest:")) return `Misafir ${player.slice(6, 10)}`;
  return player.length === 42 ? `${player.slice(0, 6)}…${player.slice(-4)}` : player;
}

/** Onaylanan kanıtı mekana işler. */
function applyToVenue(v: Venue, s: Stored): Venue {
  const proof = s.yes < PEERS_NEEDED ? "ai" : "peers";
  // Mekanı ekleyen fotoğraf zaten tabelayı ve girişi gösterir.
  if (s.target.type === "venue") {
    return { ...v, webRefs: s.verdict.webRefs, shots: { ...v.shots, entrance: { proof, photo: s.photo } } };
  }
  const t = s.target;
  if (t.type === "wifi") return { ...v, wifi: { ssid: s.claim.ssid ?? "", pass: s.claim.pass ?? "", proof } };
  if (t.type === "trait") return { ...v, traits: { ...v.traits, [t.key]: { value: s.claim.text ?? "", proof } } };
  if (t.type === "shot") return { ...v, shots: { ...v.shots, [t.key]: { proof, photo: s.photo } } };
  if (!v.outlets.some((o) => o.n === t.n)) {
    return { ...v, outlets: [...v.outlets, { n: t.n, spot: s.claim.text ?? "", proof, photo: s.photo }] };
  }
  return { ...v, outlets: v.outlets.map((o) => (o.n === t.n ? { ...o, proof, photo: s.photo } : o)) };
}

/** Mekanları ve puanları onaylanan gönderimlerden hesaplar. `rows` eskiden yeniye sıralıdır. */
export function replay(rows: Stored[], me: string | null): Pick<GameState, "venues" | "scores" | "submissions"> {
  let venues = VENUES;
  const scores = structuredClone(SEED_SCORES);
  for (const s of rows) {
    if (s.stage !== "approved") continue;
    venues = s.newVenue ? [applyToVenue(s.newVenue, s), ...venues] : venues.map((v) => (v.id === s.venueId ? applyToVenue(v, s) : v));
    const who = s.player === me ? "me" : nameOf(s.player);
    const points = (scores[s.venueId] ??= {});
    points[who] = (points[who] ?? 0) + s.points;
  }
  const submissions = rows.map((s) => toView(s, me)).filter((s) => s.mine || s.voted || s.stage === "peers").reverse();
  return { venues, scores, submissions };
}

export function toView({ player, ...s }: Stored, me: string | null): Submission {
  return { ...s, by: player === me ? "Sen" : nameOf(player), mine: player === me };
}

export function tasksOf(venues: Venue[], busy: string[]): Task[] {
  const taken = new Set(busy);
  return venues.flatMap(openTasks).filter((t) => !taken.has(targetKey(t.venueId, t.target)));
}

export const leaderOf = (venueScores: Record<string, number> | undefined) =>
  Object.entries(venueScores ?? {}).sort((a, b) => b[1] - a[1])[0] as [string, number] | undefined;

/** Cüzdan sahipliğini kanıtlayan metin. İşlem değildir, ücret ödetmez. */
export const loginMessage = (host: string, address: string, nonce: string) =>
  `GeoSnap girişi\n\nBu imza yalnızca cüzdanın senin olduğunu kanıtlar, ücreti yoktur.\n\nSite: ${host}\nCüzdan: ${address}\nKod: ${nonce}`;
