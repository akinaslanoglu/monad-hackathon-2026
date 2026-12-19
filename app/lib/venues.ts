// VENUES örnek veridir: adlar, şifreler ve ağlar kurgu. Kullanıcının eklediği mekanlar newVenue ile kurulur.

/** Bilginin nasıl doğrulandığı: yapay zeka tek başına, iki kişi onayıyla, ya da henüz doğrulanmadı. */
export type Proof = "ai" | "peers" | null;

export type SceneKind = "window" | "bench" | "counter" | "column" | "floor";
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

export type Venue = {
  id: string;
  /** Kurgu örnek mi, kullanıcının eklediği mekan mı? */
  sample: boolean;
  name: string;
  kind: string;
  street: string;
  hours: string;
  lat: number;
  lng: number;
  /** İnternette karşılaştırılabilecek fotoğraf sayısı. 0 ise ikinci aşama zorunlu. */
  webRefs: number;
  plan: PlanKind | null;
  wifi: Wifi | null;
  traits: Record<TraitKey, Trait>;
  outlets: Outlet[];
};

export const TRAIT_LABEL: Record<TraitKey, string> = {
  noise: "Ses düzeyi",
  laptop: "Laptopla oturma",
  seats: "Oturma yeri",
};

export type Target = { type: "venue" } | { type: "wifi" } | { type: "outlet"; n: number } | { type: "trait"; key: TraitKey };

export type Task = { venueId: string; target: Target; title: string; reward: string; points: number };

export const targetKey = (venueId: string, t: Target) =>
  `${venueId}:${t.type}:${t.type === "outlet" ? t.n : t.type === "trait" ? t.key : ""}`;

/** Görevler ayrı tutulmaz: mekanın eksik ya da kanıtsız her bilgisi bir görevdir. */
export function openTasks(v: Venue): Task[] {
  const tasks: Task[] = [];
  if (!v.wifi?.proof) {
    tasks.push({ venueId: v.id, target: { type: "wifi" }, title: "Wi-Fi şifresini kanıtla", reward: "0.05", points: 5 });
  }
  for (const o of v.outlets) {
    if (!o.proof) {
      tasks.push({ venueId: v.id, target: { type: "outlet", n: o.n }, title: `${o.n} numaralı prizi fotoğrafla`, reward: "0.03", points: 3 });
    }
  }
  // Krokisi olmayan (kullanıcının eklediği) mekanda priz listesi kullanıcıların ekledikleriyle büyür.
  if (!v.plan) {
    const n = v.outlets.length + 1;
    tasks.push({ venueId: v.id, target: { type: "outlet", n }, title: n === 1 ? "İlk prizi ekle" : "Yeni priz ekle", reward: "0.03", points: 3 });
  }
  for (const key of Object.keys(TRAIT_LABEL) as TraitKey[]) {
    if (!v.traits[key]?.proof) {
      tasks.push({ venueId: v.id, target: { type: "trait", key }, title: `${TRAIT_LABEL[key]} bilgisini kanıtla`, reward: "0.02", points: 2 });
    }
  }
  return tasks;
}

/** Haritada işaretlenen yeni mekan: var olduğu dahil her şeyi kanıt ister. */
export const newVenue = (p: { name: string; kind: string; street: string; lat: number; lng: number }): Venue => ({
  ...p, id: `v${Date.now()}`, sample: false, hours: "", webRefs: 0, plan: null, wifi: null, outlets: [],
  traits: { noise: null, laptop: null, seats: null },
});

export const venueTask = (v: Venue): Task => ({
  venueId: v.id, target: { type: "venue" }, title: "Mekanı kanıtla", reward: "0.05", points: 5,
});

export const VENUES: Venue[] = [
  {
    id: "kiyi", sample: true, name: "Kıyı Kahve", kind: "Kafe", street: "Moda Caddesi", hours: "08.00 – 23.00",
    lat: 40.98395, lng: 29.02555, webRefs: 34, plan: "corner",
    wifi: { ssid: "KiyiKahve_Misafir", pass: "filtre2026", mbps: 48, proof: "ai" },
    traits: {
      noise: { value: "Öğlene kadar sakin", proof: "peers" },
      laptop: { value: "Hafta içi serbest", proof: "ai" },
      seats: null,
    },
    outlets: [
      { n: 1, spot: "Pencere kenarı, ikili masanın altında", scene: "window", x: 24, y: 8, proof: "ai" },
      { n: 2, spot: "Duvar boyunca uzanan sedirin üstünde", scene: "bench", x: 5, y: 52, proof: "ai" },
      { n: 3, spot: "Barın müşteri tarafında, tezgah altında", scene: "counter", x: 71, y: 56, proof: "peers" },
      { n: 4, spot: "Tuğla kolonun arkasında", scene: "column", x: 52, y: 92, proof: null },
    ],
  },
  {
    id: "defter", sample: true, name: "Defter Kafe", kind: "Çalışma kafesi", street: "Şair Nefi Sokak", hours: "09.00 – 00.00",
    lat: 40.98655, lng: 29.02775, webRefs: 18, plan: "hall",
    wifi: { ssid: "Defter-5G", pass: "kareli-defter", mbps: 92, proof: "ai" },
    traits: {
      noise: { value: "Sessiz salon var", proof: "ai" },
      laptop: { value: "Süre sınırı yok", proof: "ai" },
      seats: { value: "38 kişilik, 6 ortak masa", proof: "peers" },
    },
    outlets: [
      { n: 1, spot: "Ortak masanın altındaki yer kutusu", scene: "floor", x: 33, y: 47, proof: "ai" },
      { n: 2, spot: "İkinci ortak masanın yer kutusu", scene: "floor", x: 62, y: 47, proof: "ai" },
      { n: 3, spot: "Sokağa bakan pencerenin altında", scene: "window", x: 30, y: 8, proof: "ai" },
      { n: 4, spot: "Arka duvardaki sedirin üstünde", scene: "bench", x: 95, y: 50, proof: "peers" },
      { n: 5, spot: "Kolonun giriş tarafında", scene: "column", x: 5, y: 60, proof: "ai" },
    ],
  },
  {
    id: "yokus", sample: true, name: "Yokuş Kahve", kind: "Kahveci", street: "Dr. Esat Işık Caddesi", hours: "07.30 – 20.00",
    lat: 40.98195, lng: 29.0281, webRefs: 0, plan: "long",
    wifi: null,
    traits: { noise: { value: "Kalabalık ve gürültülü", proof: "peers" }, laptop: null, seats: { value: "12 kişilik", proof: "peers" } },
    outlets: [
      { n: 1, spot: "Tezgahın sonundaki taburenin altında", scene: "counter", x: 46, y: 34, proof: "peers" },
      { n: 2, spot: "Girişteki pencerenin altında", scene: "window", x: 5, y: 62, proof: null },
    ],
  },
  {
    id: "firin", sample: true, name: "Ada Fırın", kind: "Fırın kafe", street: "Bademaltı Sokak", hours: "07.00 – 21.00",
    lat: 40.98825, lng: 29.02505, webRefs: 11, plan: "corner",
    wifi: { ssid: "AdaFirin", pass: "simit1453", mbps: 21, proof: "peers" },
    traits: { noise: { value: "Sabahları yoğun", proof: "ai" }, laptop: { value: "Öğle saatinde yasak", proof: "peers" }, seats: { value: "20 kişilik", proof: "ai" } },
    outlets: [{ n: 1, spot: "Sedirin köşesinde, alçakta", scene: "bench", x: 5, y: 40, proof: "ai" }],
  },
  {
    id: "mola", sample: true, name: "Mola Çalışma Evi", kind: "Ortak çalışma alanı", street: "Mühürdar Caddesi", hours: "08.00 – 02.00",
    lat: 40.98775, lng: 29.02245, webRefs: 0, plan: "hall",
    wifi: { ssid: "Mola_Uye", pass: "uzunmola88", mbps: 180, proof: "peers" },
    traits: { noise: { value: "Telefon görüşmesi yasak", proof: "peers" }, laptop: { value: "Süre sınırı yok", proof: "peers" }, seats: null },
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
    id: "rihtim", sample: true, name: "Rıhtım 14", kind: "Kafe", street: "Rıhtım Caddesi", hours: "09.00 – 22.00",
    lat: 40.99085, lng: 29.0247, webRefs: 52, plan: "long",
    wifi: { ssid: "Rihtim14", pass: "vapur-1745", mbps: 35, proof: "ai" },
    traits: { noise: { value: "Cadde sesi var", proof: "ai" }, laptop: { value: "Serbest", proof: "ai" }, seats: { value: "26 kişilik", proof: "ai" } },
    outlets: [
      { n: 1, spot: "Tezgahın altında, ortada", scene: "counter", x: 46, y: 34, proof: "ai" },
      { n: 2, spot: "Vapura bakan pencerede", scene: "window", x: 5, y: 62, proof: "ai" },
      { n: 3, spot: "En arkadaki sedirin üstünde", scene: "bench", x: 95, y: 60, proof: "ai" },
    ],
  },
];
