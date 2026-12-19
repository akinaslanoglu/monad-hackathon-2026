import type { Category } from "./categories";

// VENUES örnek veridir: adlar, şifreler ve ağlar kurgu. Kullanıcının eklediği mekanlar newVenue ile kurulur.

/** Bilginin nasıl doğrulandığı: yapay zeka tek başına, iki kişi onayıyla, sunumda elle, ya da henüz doğrulanmadı. */
export type Proof = "ai" | "peers" | "manual" | null;

export type SceneKind = "window" | "bench" | "counter" | "column" | "floor" | "facade" | "menu" | "tables" | "wifi";
export type PlanKind = "corner" | "long" | "hall";

export type Outlet = {
  n: number;
  spot: string;
  scene?: SceneKind;
  /** Kroki üzerindeki yer, yüzde. Krokisi olmayan mekanda yok. */
  x?: number;
  y?: number;
  proof: Proof;
  /** Kullanıcının yüklediği gerçek fotoğraf; yoksa temsili çizim gösterilir */
  photo?: string;
};

export type Wifi = { ssid: string; pass: string; mbps?: number; proof: Proof };
export type TraitKey = "noise" | "laptop" | "seats";
export type Trait = { value: string; proof: Proof } | null;

/** Mekanın genel fotoğrafları */
export type ShotKey = "entrance" | "menu" | "workspace" | "order" | "corner";
export type Shot = { proof: Proof; photo?: string } | null;

export type Venue = {
  id: string;
  /** Kurgu örnek mi, kullanıcının eklediği mekan mı? */
  sample: boolean;
  name: string;
  category: Category;
  street: string;
  hours: string;
  /** Ekleyenin kısa tanıtımı; kanıtlanmaz */
  about?: string;
  lat: number;
  lng: number;
  /** İnternette karşılaştırılabilecek fotoğraf sayısı. 0 ise ikinci aşama zorunlu. */
  webRefs: number;
  plan: PlanKind | null;
  wifi: Wifi | null;
  traits: Record<TraitKey, Trait>;
  /** Mekanın genel fotoğrafları; null ise henüz çekilmedi */
  shots: Partial<Record<ShotKey, Shot>>;
  outlets: Outlet[];
};

export const TRAIT_LABEL: Record<TraitKey, string> = {
  noise: "Ses düzeyi",
  laptop: "Laptopla oturma",
  seats: "Oturma yeri",
};

type TaskText = Pick<Task, "title" | "brief" | "reward" | "points">;

const SHOT_TASKS: Record<ShotKey, TaskText> = {
  menu: { title: "Bugün menüde ne var?", brief: "Menüyü okunacak kadar yakından çek", reward: "0.05", points: 10 },
  order: { title: "Ne yedin, ne içtin?", brief: "Siparişini masada çek, arkada mekan da görünsün", reward: "0.05", points: 10 },
  workspace: { title: "Oturduğun masayı göster", brief: "Masalar ve oturma düzeni görünsün", reward: "0.08", points: 15 },
  corner: { title: "En sevdiğin köşe neresi?", brief: "Mekanda oturmayı en sevdiğin yeri çek", reward: "0.05", points: 10 },
  entrance: { title: "Kapıdan nasıl görünüyor?", brief: "Giriş ve adının yazdığı tabela aynı karede olsun", reward: "0.05", points: 10 },
};

const TRAIT_TASKS: Record<TraitKey, Pick<Task, "title" | "brief">> = {
  noise: { title: "İçerisi şu an ne kadar sesli?", brief: "Salonu çek, sesi bir iki kelimeyle anlat" },
  laptop: { title: "Laptopla oturan var mı?", brief: "Salonu çek, laptopla oturmaya izin verilip verilmediğini yaz" },
  seats: { title: "Arkadaşlarla sığar mıyız?", brief: "Salonu çek, kaç kişilik yer olduğunu yaz" },
};

/** Priz görevi, kişinin oturduğu yerden sorulur. */
const OUTLET_TITLE: Partial<Record<SceneKind, string>> = {
  window: "Pencere kenarında şarj olur mu?",
  bench: "Sedirde otururken şarj olur mu?",
  counter: "Barda otururken şarj olur mu?",
  column: "Kolonun yanında şarj olur mu?",
  floor: "Ortak masada şarj olur mu?",
};

/** Görevin adı. `scene`, yeri bilinen prizin nerede olduğudur. */
export function taskTitle(t: Target, scene?: SceneKind): string {
  if (t.type === "venue") return "Mekanı kanıtla";
  if (t.type === "wifi") return "Wi-Fi şifresini öğren";
  if (t.type === "shot") return SHOT_TASKS[t.key].title;
  if (t.type === "trait") return TRAIT_TASKS[t.key].title;
  return (scene && OUTLET_TITLE[scene]) ?? "Laptopunu nerede şarj ettin?";
}

export type Target = { type: "venue" } | { type: "wifi" } | { type: "outlet"; n: number } | { type: "trait"; key: TraitKey } | { type: "shot"; key: ShotKey };

export type Task = { venueId: string; target: Target; title: string; /** Fotoğrafta aranan şey */ brief: string; reward: string; points: number };

export const targetKey = (venueId: string, t: Target) =>
  `${venueId}:${t.type}:${t.type === "outlet" ? t.n : t.type === "trait" || t.type === "shot" ? t.key : ""}`;

/** Görevler ayrı tutulmaz: mekanın eksik ya da kanıtsız her bilgisi bir görevdir. */
export function openTasks(v: Venue): Task[] {
  const tasks: Task[] = [];
  const add = (target: Target, t: Omit<TaskText, "title">, scene?: SceneKind) => tasks.push({ venueId: v.id, target, title: taskTitle(target, scene), ...t });
  if (!v.wifi?.proof) {
    add({ type: "wifi" }, { brief: "Kasaya sor, şifrenin yazdığı kartı, fişi ya da tabelayı çek. İki farklı kullanıcı doğrular", reward: "0.10", points: 20 });
  }
  for (const o of v.outlets) {
    if (!o.proof) add({ type: "outlet", n: o.n }, { brief: `${o.spot}. Priz ve yanındaki oturma yeri aynı karede görünsün`, reward: "0.10", points: 20 }, o.scene);
  }
  // Krokisi olmayan (kullanıcının eklediği) mekanda priz listesi kullanıcıların ekledikleriyle büyür.
  if (!v.plan) {
    add({ type: "outlet", n: v.outlets.length + 1 }, { brief: "Kullandığın prizi ve yanındaki oturma yerini aynı karede çek", reward: "0.10", points: 20 });
  }
  for (const key of Object.keys(SHOT_TASKS) as ShotKey[]) {
    if (!v.shots[key]?.proof) add({ type: "shot", key }, { brief: SHOT_TASKS[key].brief, reward: SHOT_TASKS[key].reward, points: SHOT_TASKS[key].points });
  }
  for (const key of Object.keys(TRAIT_TASKS) as TraitKey[]) {
    if (!v.traits[key]?.proof) add({ type: "trait", key }, { brief: TRAIT_TASKS[key].brief, reward: "0.02", points: 5 });
  }
  return tasks;
}

export type VenueDraft = {
  name: string; category: Category; street: string; hours: string; about: string; lat: number; lng: number;
  traits: Record<TraitKey, string>;
  /** Prizlerin yeri, en fazla MAX_OUTLETS */
  outlets: string[];
};

export const MAX_OUTLETS = 6;

/** Haritada işaretlenen yeni mekan: ekleyenin yazdıkları görünür ama kanıtlanana kadar her biri açık görevdir. */
export const newVenue = ({ traits, outlets, ...p }: VenueDraft): Venue => {
  const trait = (value: string): Trait => (value ? { value, proof: null } : null);
  return {
    ...p, id: `v${Date.now()}`, sample: false, webRefs: 0, plan: null, wifi: null,
    outlets: outlets.map((spot, i) => ({ n: i + 1, spot, proof: null })),
    traits: { noise: trait(traits.noise), laptop: trait(traits.laptop), seats: trait(traits.seats) },
    shots: { entrance: null, menu: null, workspace: null },
  };
};

export const venueTask = (v: Venue): Task => ({
  venueId: v.id, target: { type: "venue" }, title: taskTitle({ type: "venue" }), brief: "Tabela ve giriş kapısı aynı karede olsun. Priz, menü ve masaları mekan eklendikten sonra çekersin", reward: "0.05", points: 10,
});

export const VENUES: Venue[] = [
  {
    id: "kiyi", sample: true, name: "Avlu Kahve", category: "cafe", street: "Hunat Hatun Caddesi", hours: "08.00 – 23.00",
    lat: 38.72235, lng: 35.4916, webRefs: 34, plan: "corner",
    wifi: { ssid: "AvluKahve_Misafir", pass: "filtre2026", mbps: 48, proof: "peers" },
    traits: {
      noise: { value: "Öğlene kadar sakin", proof: "peers" },
      laptop: { value: "Hafta içi serbest", proof: "ai" },
      seats: null,
    },
    shots: { entrance: { proof: "ai" }, menu: { proof: "ai" }, workspace: null },
    outlets: [
      { n: 1, spot: "Pencere kenarı, ikili masanın altında", scene: "window", x: 24, y: 8, proof: "ai" },
      { n: 2, spot: "Duvar boyunca uzanan sedirin üstünde", scene: "bench", x: 5, y: 52, proof: "ai" },
      { n: 3, spot: "Barın müşteri tarafında, tezgah altında", scene: "counter", x: 71, y: 56, proof: "peers" },
      { n: 4, spot: "Tuğla kolonun arkasında", scene: "column", x: 52, y: 92, proof: null },
    ],
  },
  {
    id: "defter", sample: true, name: "Defter Kafe", category: "library", street: "Tekin Sokak", hours: "09.00 – 00.00",
    lat: 38.7239, lng: 35.485, webRefs: 18, plan: "hall",
    wifi: { ssid: "Defter-5G", pass: "kareli-defter", mbps: 92, proof: "peers" },
    traits: {
      noise: { value: "Sessiz salon var", proof: "ai" },
      laptop: { value: "Süre sınırı yok", proof: "ai" },
      seats: { value: "38 kişilik, 6 ortak masa", proof: "peers" },
    },
    shots: { entrance: { proof: "ai" }, menu: { proof: "ai" }, workspace: { proof: "ai" } },
    outlets: [
      { n: 1, spot: "Ortak masanın altındaki yer kutusu", scene: "floor", x: 33, y: 47, proof: "ai" },
      { n: 2, spot: "İkinci ortak masanın yer kutusu", scene: "floor", x: 62, y: 47, proof: "ai" },
      { n: 3, spot: "Sokağa bakan pencerenin altında", scene: "window", x: 30, y: 8, proof: "ai" },
      { n: 4, spot: "Arka duvardaki sedirin üstünde", scene: "bench", x: 95, y: 50, proof: "peers" },
      { n: 5, spot: "Kolonun giriş tarafında", scene: "column", x: 5, y: 60, proof: "ai" },
    ],
  },
  {
    id: "yokus", sample: true, name: "Yokuş Kahve", category: "roastery", street: "Zenneci Sokak", hours: "07.30 – 20.00",
    lat: 38.7206, lng: 35.4937, webRefs: 0, plan: "long",
    wifi: null,
    traits: { noise: { value: "Kalabalık ve gürültülü", proof: "peers" }, laptop: null, seats: { value: "12 kişilik", proof: "peers" } },
    shots: { entrance: { proof: "peers" }, menu: null, workspace: null },
    outlets: [
      { n: 1, spot: "Tezgahın sonundaki taburenin altında", scene: "counter", x: 46, y: 34, proof: "peers" },
      { n: 2, spot: "Girişteki pencerenin altında", scene: "window", x: 5, y: 62, proof: null },
    ],
  },
  {
    id: "firin", sample: true, name: "Ada Fırın", category: "bakery", street: "Turan Caddesi", hours: "07.00 – 21.00",
    lat: 38.7186, lng: 35.4895, webRefs: 11, plan: "corner",
    wifi: { ssid: "AdaFirin", pass: "simit1453", mbps: 21, proof: "peers" },
    traits: { noise: { value: "Sabahları yoğun", proof: "ai" }, laptop: { value: "Öğle saatinde yasak", proof: "peers" }, seats: { value: "20 kişilik", proof: "ai" } },
    shots: { entrance: { proof: "ai" }, menu: null, workspace: { proof: "ai" } },
    outlets: [{ n: 1, spot: "Sedirin köşesinde, alçakta", scene: "bench", x: 5, y: 40, proof: "ai" }],
  },
  {
    id: "mola", sample: true, name: "Mola Çalışma Evi", category: "cowork", street: "Atatürk Bulvarı", hours: "08.00 – 02.00",
    lat: 38.7231, lng: 35.4815, webRefs: 0, plan: "hall",
    wifi: { ssid: "Mola_Uye", pass: "uzunmola88", mbps: 180, proof: "peers" },
    traits: { noise: { value: "Telefon görüşmesi yasak", proof: "peers" }, laptop: { value: "Süre sınırı yok", proof: "peers" }, seats: null },
    shots: { entrance: { proof: "peers" }, menu: null, workspace: { proof: "peers" } },
    outlets: [
      { n: 1, spot: "Birinci masanın yer kutusu", scene: "floor", x: 33, y: 47, proof: "peers" },
      { n: 2, spot: "İkinci masanın yer kutusu", scene: "floor", x: 62, y: 47, proof: "peers" },
      { n: 3, spot: "Pencere önündeki tekli masada", scene: "window", x: 68, y: 8, proof: null },
      { n: 4, spot: "Arka duvardaki sedirde", scene: "bench", x: 95, y: 50, proof: null },
      { n: 5, spot: "Girişteki kolonda", scene: "column", x: 5, y: 60, proof: "peers" },
      { n: 6, spot: "Mutfak tezgahının altında", scene: "counter", x: 78, y: 88, proof: "peers" },
    ],
  },
  {
    id: "rihtim", sample: true, name: "Otak 14", category: "cafe", street: "Otak Sokak", hours: "09.00 – 22.00",
    lat: 38.7251, lng: 35.4878, webRefs: 52, plan: "long",
    wifi: null,
    traits: { noise: { value: "Cadde sesi var", proof: "ai" }, laptop: { value: "Serbest", proof: "ai" }, seats: { value: "26 kişilik", proof: "ai" } },
    shots: { entrance: { proof: "ai" }, menu: { proof: "ai" }, workspace: null },
    outlets: [
      { n: 1, spot: "Tezgahın altında, ortada", scene: "counter", x: 46, y: 34, proof: "ai" },
      { n: 2, spot: "Sokağa bakan pencerede", scene: "window", x: 5, y: 62, proof: "ai" },
      { n: 3, spot: "En arkadaki sedirin üstünde", scene: "bench", x: 95, y: 60, proof: "ai" },
    ],
  },
  {
    id: "sofra", sample: true, name: "Sofra Hunat", category: "restaurant", street: "Hoca Ahmet Yesevi Bulvarı", hours: "12.00 – 00.00",
    lat: 38.7218, lng: 35.496, webRefs: 27, plan: "corner",
    wifi: { ssid: "SofraHunat", pass: "yaprak-sarma", mbps: 30, proof: "peers" },
    traits: { noise: { value: "Akşamları canlı", proof: "ai" }, laptop: { value: "Öğle servisi dışında", proof: "peers" }, seats: { value: "54 kişilik", proof: "ai" } },
    shots: { entrance: { proof: "ai" }, menu: null, workspace: { proof: "ai" } },
    outlets: [
      { n: 1, spot: "Pencere kenarındaki ikili masada", scene: "window", x: 56, y: 8, proof: "ai" },
      { n: 2, spot: "Sedirin üstünde, duvarda", scene: "bench", x: 5, y: 52, proof: "ai" },
    ],
  },
];
