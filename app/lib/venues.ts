import type { Category } from "./categories";

// VENUES örnek veridir: adlar, şifreler ve ağlar kurgu. Kullanıcının eklediği mekanlar newVenue ile kurulur.

/** Bilginin nasıl doğrulandığı: yapay zeka tek başına, iki kişi onayıyla, sunumda elle, ya da henüz doğrulanmadı. */
export type Proof = "ai" | "peers" | "manual" | null;

export type SceneKind = "window" | "bench" | "counter" | "column" | "floor" | "facade" | "menu" | "tables";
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
export type ShotKey = "entrance" | "menu" | "workspace";
export type Shot = { proof: Proof; photo?: string } | null;

export type Venue = {
  id: string;
  /** Kurgu örnek mi, kullanıcının eklediği mekan mı? */
  sample: boolean;
  name: string;
  category: Category;
  street: string;
  hours: string;
  lat: number;
  lng: number;
  /** İnternette karşılaştırılabilecek fotoğraf sayısı. 0 ise ikinci aşama zorunlu. */
  webRefs: number;
  plan: PlanKind | null;
  wifi: Wifi | null;
  traits: Record<TraitKey, Trait>;
  /** Mekanın genel fotoğrafları; null ise henüz çekilmedi */
  shots: Record<ShotKey, Shot>;
  outlets: Outlet[];
};

export const TRAIT_LABEL: Record<TraitKey, string> = {
  noise: "Ses düzeyi",
  laptop: "Laptopla oturma",
  seats: "Oturma yeri",
};

const SHOT_TASKS: Record<ShotKey, Pick<Task, "title" | "brief" | "reward" | "points">> = {
  entrance: { title: "Girişi ve tabelayı çek", brief: "Mekanın dış cephesi ve adının yazdığı tabela aynı karede görünmeli", reward: "0.05", points: 10 },
  menu: { title: "Güncel menüyü çek", brief: "Mekanın menüsü okunaklı biçimde görünmeli", reward: "0.05", points: 10 },
  workspace: { title: "Çalışma alanını göster", brief: "Masalar ve oturma düzeni görünmeli", reward: "0.08", points: 15 },
};

export type Target = { type: "venue" } | { type: "wifi" } | { type: "outlet"; n: number } | { type: "trait"; key: TraitKey } | { type: "shot"; key: ShotKey };

export type Task = { venueId: string; target: Target; title: string; /** Fotoğrafta aranan şey */ brief: string; reward: string; points: number };

export const targetKey = (venueId: string, t: Target) =>
  `${venueId}:${t.type}:${t.type === "outlet" ? t.n : t.type === "trait" || t.type === "shot" ? t.key : ""}`;

/** Görevler ayrı tutulmaz: mekanın eksik ya da kanıtsız her bilgisi bir görevdir. */
export function openTasks(v: Venue): Task[] {
  const tasks: Task[] = [];
  if (!v.wifi?.proof) {
    tasks.push({ venueId: v.id, target: { type: "wifi" }, title: "Wi-Fi bilgisini bul", brief: "Wi-Fi adı ve şifresinin yazdığı tabela, fiş ya da kart okunaklı görünmeli", reward: "0.10", points: 20 });
  }
  for (const o of v.outlets) {
    if (!o.proof) {
      tasks.push({ venueId: v.id, target: { type: "outlet", n: o.n }, title: `${o.n} numaralı prizi göster`, brief: `${o.spot}. Priz ve etrafındaki oturma alanı aynı karede görünmeli`, reward: "0.10", points: 20 });
    }
  }
  // Krokisi olmayan (kullanıcının eklediği) mekanda priz listesi kullanıcıların ekledikleriyle büyür.
  if (!v.plan) {
    const n = v.outlets.length + 1;
    tasks.push({ venueId: v.id, target: { type: "outlet", n }, title: n === 1 ? "Prizlerin yerini göster" : "Yeni priz ekle", brief: "Müşterilerin kullanabileceği bir priz ve etrafındaki oturma alanı görünmeli", reward: "0.10", points: 20 });
  }
  for (const key of Object.keys(SHOT_TASKS) as ShotKey[]) {
    if (!v.shots[key]?.proof) tasks.push({ venueId: v.id, target: { type: "shot", key }, ...SHOT_TASKS[key] });
  }
  for (const key of Object.keys(TRAIT_LABEL) as TraitKey[]) {
    if (!v.traits[key]?.proof) {
      tasks.push({ venueId: v.id, target: { type: "trait", key }, title: `${TRAIT_LABEL[key]} bilgisini ekle`, brief: "Salonun geneli görünmeli, bilgiyi kısaca yaz", reward: "0.02", points: 5 });
    }
  }
  return tasks;
}

/** Haritada işaretlenen yeni mekan: var olduğu dahil her şeyi kanıt ister. */
export const newVenue = (p: { name: string; category: Category; street: string; lat: number; lng: number }): Venue => ({
  ...p, id: `v${Date.now()}`, sample: false, hours: "", webRefs: 0, plan: null, wifi: null, outlets: [],
  traits: { noise: null, laptop: null, seats: null },
  shots: { entrance: null, menu: null, workspace: null },
});

export const venueTask = (v: Venue): Task => ({
  venueId: v.id, target: { type: "venue" }, title: "Mekanı kanıtla", brief: "Tabela ve giriş kapısı aynı karede olsun", reward: "0.05", points: 10,
});

export const VENUES: Venue[] = [
  {
    id: "kiyi", sample: true, name: "Avlu Kahve", category: "cafe", street: "Hunat Hatun Caddesi", hours: "08.00 – 23.00",
    lat: 38.72235, lng: 35.4916, webRefs: 34, plan: "corner",
    wifi: { ssid: "AvluKahve_Misafir", pass: "filtre2026", mbps: 48, proof: "ai" },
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
    wifi: { ssid: "Defter-5G", pass: "kareli-defter", mbps: 92, proof: "ai" },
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
    wifi: { ssid: "Otak14", pass: "erciyes-3917", mbps: 35, proof: "ai" },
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
    wifi: { ssid: "SofraHunat", pass: "yaprak-sarma", mbps: 30, proof: "ai" },
    traits: { noise: { value: "Akşamları canlı", proof: "ai" }, laptop: { value: "Öğle servisi dışında", proof: "peers" }, seats: { value: "54 kişilik", proof: "ai" } },
    shots: { entrance: { proof: "ai" }, menu: null, workspace: { proof: "ai" } },
    outlets: [
      { n: 1, spot: "Pencere kenarındaki ikili masada", scene: "window", x: 56, y: 8, proof: "ai" },
      { n: 2, spot: "Sedirin üstünde, duvarda", scene: "bench", x: 5, y: 52, proof: "ai" },
    ],
  },
];
