import { formatEther, parseEther } from "viem";
import { type SceneKind, type Target, type Task, type Venue, VENUES, openTasks, targetKey, taskTitle } from "./venues";
import { BY_PEOPLE, PEERS_NEEDED, type Stage, type Verdict } from "./verify";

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
  /** Yapay zeka ya da iki kişi değil, sunumda elle onaylandı */
  manual?: boolean;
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
export type Submission = Omit<Stored, "player"> & { by: string; mine: boolean; /** Hazır örnek: oylanır ama göndereni gerçek olmadığı için ödenmez */ sample: boolean };

/** İşletmenin puan karşılığı verdiği indirim */
export type Offer = { id: string; venueId: string; title: string; cost: number };

/** Puanla alınan, kasada bir kez geçen kod */
export type Coupon = { code: string; offerId: string; venueId: string; title: string; used: boolean };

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
  /** Cüzdan imzasız, yalnızca adresiyle eklenebilir mi? */
  openLogin: boolean;
  /** Sunumda gönderen kendi fotoğrafını elle onaylayabilir mi? */
  manualApprove: boolean;
  /** mekan => kapak görseli */
  covers: Record<string, string>;
  offers: Offer[];
  /** Bakan oyuncunun kodları */
  coupons: Coupon[];
  /** Bakan oyuncunun harcayabileceği puan */
  points: number;
  /** Bu oturum fotoğraf gönderip oy verebilir mi? */
  canPlay: boolean;
  canVote: boolean;
  /** Ödülleri kendiliğinden ödeyen ana bankanın adresi; yoksa ödeme elle yapılır */
  bank: `0x${string}` | null;
  /** Ana bankada MON bitti, ödemeler bekliyor */
  bankEmpty: boolean;
  /** Cüzdan doğrulamasında imzalanacak tek kullanımlık kod */
  nonce: string;
};

const seed = (venueId: string, target: Target, player: string, yes: number, scene: SceneKind, more: { claim?: Claim; verdict?: Partial<Verdict> } = {}) => {
  const venue = VENUES.find((v) => v.id === venueId)!;
  const { title, reward, points } = openTasks(venue).find((t) => targetKey(venueId, t.target) === targetKey(venueId, target))!;
  const verdict = { constraint: 93, place: 92, truth: 90, webRefs: venue.webRefs, score: 91, ...more.verdict };
  const data: SubmissionData = { venueId, venueName: venue.name, target, title, reward, points, scene, claim: more.claim ?? {}, verdict };
  return { player, yes, data };
};

/** Veritabanında olmayan örnek gönderimler açılışta yazılır. Sıra numara verir: yenisi sona eklenir. */
export const SEED_SUBMISSIONS = [
  seed("mola", { type: "outlet", n: 3 }, "0x4f1c…a20e", 1, "window"),
  seed("yokus", { type: "outlet", n: 2 }, "0x91bd…7c34", 0, "window"),
  seed("rihtim", { type: "wifi" }, "0x7ae2…51d8", 1, "wifi", { claim: { ssid: "Otak14", pass: "erciyes-3917" }, verdict: BY_PEOPLE }),
  seed("sofra", { type: "shot", key: "menu" }, "0x4f1c…a20e", 1, "menu", {
    verdict: { constraint: 84, place: 76, truth: 81, score: 80, reason: "Menü net görünüyor, hangi mekana ait olduğu kareden anlaşılmıyor." },
  }),
  seed("defter", { type: "shot", key: "corner" }, "0xc3f0…9b16", 1, "bench", {
    verdict: { constraint: 82, place: 79, truth: 85, score: 82, reason: "Oturma köşesi görünüyor, mekanı ayırt eden bir işaret yok." },
  }),
  seed("mola", { type: "trait", key: "seats" }, "0x7ae2…51d8", 1, "tables", {
    claim: { text: "30 kişilik" },
    verdict: { constraint: 78, place: 83, truth: 88, score: 84, reason: "Masalar görünüyor, salonun tamamı karede olmadığı için sayı doğrulanamadı." },
  }),
  seed("yokus", { type: "trait", key: "laptop" }, "0xc3f0…9b16", 0, "tables", {
    claim: { text: "Hafta içi serbest" },
    verdict: { constraint: 74, place: 80, truth: 86, score: 81, reason: "Çalışma masaları görünüyor, kuralın yazdığı bir tabela yok." },
  }),
  // Bilerek yanlış: menü istenirken tezgahın altı çekilmiş
  seed("mola", { type: "shot", key: "menu" }, "0x91bd…7c34", 0, "counter", {
    verdict: { constraint: 52, place: 74, truth: 83, score: 71, reason: "Karede menü değil, tezgahın altındaki priz görünüyor." },
  }),
];

/** Örnek mekanların kurgu indirimleri */
export const SEED_OFFERS: Offer[] = [
  { id: "ornek-1", venueId: "kiyi", title: "Filtre kahvede %10 indirim", cost: 20 },
  { id: "ornek-2", venueId: "defter", title: "İkinci kahve yarı fiyatına", cost: 40 },
  { id: "ornek-3", venueId: "firin", title: "Simidin yanında çay", cost: 15 },
  { id: "ornek-4", venueId: "mola", title: "Günlük masada %20 indirim", cost: 60 },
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
  const proof = s.manual ? "manual" : s.yes < PEERS_NEEDED ? "ai" : "peers";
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

/** Eski kayıtlar da bugünkü görev adıyla görünür. */
function titleOf({ target: t, venueId }: Pick<Stored, "target" | "venueId">): string {
  const scene = t.type === "outlet" ? VENUES.find((v) => v.id === venueId)?.outlets.find((o) => o.n === t.n)?.scene : undefined;
  return taskTitle(t, scene);
}

export function toView({ player, ...s }: Stored, me: string | null): Submission {
  return { ...s, title: titleOf(s), by: player === me ? "Sen" : nameOf(player), mine: player === me, sample: player.includes("…") };
}

export type Accounts = {
  users: { wallet: string; name: string; me: boolean; approved: number; paid: string }[];
  payments: { id: number; to: string; title: string; venue: string; reward: string; tx: string }[];
  businesses: { id: string; name: string; category: Venue["category"]; approved: number; paid: string }[];
};

/** Hesap dökümü: kim ne kazandı, hangi işletme için ne ödendi. Yalnızca Monad'da kesinleşen ödemeler sayılır. */
export function accountsOf(rows: Stored[], users: string[], me: string): Accounts {
  const approved = rows.filter((s) => s.stage === "approved");
  const summary = (list: Stored[]) => ({
    approved: list.length,
    paid: formatEther(list.reduce((sum, s) => (s.paidTx ? sum + parseEther(s.reward) : sum), 0n)),
  });
  return {
    users: users.map((wallet) => ({ wallet, name: nameOf(wallet), me: wallet === me, ...summary(approved.filter((s) => s.player === wallet)) })),
    payments: approved.flatMap((s) => (s.paidTx ? [{ id: s.id, to: nameOf(s.player), title: titleOf(s), venue: s.venueName, reward: s.reward, tx: s.paidTx }] : [])).reverse().slice(0, 20),
    businesses: replay(rows, me).venues.map(({ id, name, category }) => ({ id, name, category, ...summary(approved.filter((s) => s.venueId === id)) })),
  };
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
