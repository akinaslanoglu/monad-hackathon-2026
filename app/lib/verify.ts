/** Yapay zeka yargıcının fotoğrafa verdiği puanlar, 0–100. */
export type Verdict = {
  /** Kısıta uyum: istenen mekan/nesne karede var mı? */
  constraint: number;
  /** Konum: fotoğraftaki yer haritada seçilen noktayla uyuşuyor mu? */
  place: number;
  /** Doğruluk: fotoğraf orada mı çekilmiş, ekrandan ya da internetten mi? */
  truth: number;
  /** İnternette bulunan, fotoğrafla örtüşen kaynak sayısı */
  webRefs: number;
  /** Ödül skoru */
  score: number;
  /** false: cihaz konumu alınamadı, ödül tek başına yapay zekayla çıkmaz */
  located?: boolean;
  /** Yapay zekanın kısa gerekçesi */
  reason?: string;
};

export type Stage = "peers" | "approved" | "rejected";

export const PASS_SCORE = 85;
export const FAIL_SCORE = 50;
export const PEERS_NEEDED = 2;

/** Ödeme kararı. İnternette eşleşme ya da cihaz konumu yoksa skor ne olursa olsun iki kişinin onayı gerekir. */
export function decide(v: Verdict): Stage {
  if (v.constraint < FAIL_SCORE || v.place < FAIL_SCORE || v.truth < FAIL_SCORE) return "rejected";
  if (v.webRefs === 0 || v.located === false || v.score < PASS_SCORE) return "peers";
  return "approved";
}

const scoreOf = (constraint: number, place: number, truth: number) => Math.round(constraint * 0.3 + place * 0.3 + truth * 0.4);

/** Modelin ham yanıtı (lib/vlm.ts) */
export type VlmResult = {
  constraint: number;
  place: number;
  truth: number;
  screen_or_copy: boolean;
  matching_sources: string[];
  reason: string;
};

type Point = { lat: number; lng: number };
export type DeviceLocation = Point & { /** metre */ accuracy: number };

/** Cihaz mekana en fazla bu kadar uzak olabilir (metre); GPS hatası ayrıca eklenir. */
export const NEAR_M = 150;

function distance(a: Point, b: Point): number {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

const percent = (n: number) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));

/** Modelin puanlarını cihaz konumuyla birleştirir. Skoru model değil bu fonksiyon hesaplar. */
export function toVerdict(raw: VlmResult, venue: Point, device: DeviceLocation | null): Verdict {
  const constraint = percent(raw.constraint);
  const truth = raw.screen_or_copy ? Math.min(percent(raw.truth), 10) : percent(raw.truth);
  let place = percent(raw.place);
  if (device) {
    const near = distance(device, venue) <= NEAR_M + Math.min(Math.max(device.accuracy, 0), NEAR_M);
    if (!near) place = Math.min(place, 10);
    // Model başka bir yer gördüyse yakın olmak bunu düzeltmez.
    else if (place >= FAIL_SCORE) place = Math.round((place + 100) / 2);
  }
  return { constraint, place, truth, webRefs: raw.matching_sources.length, score: scoreOf(constraint, place, truth), located: device !== null, reason: raw.reason };
}

export type Evidence = {
  photo: File;
  name: string;
  street: string;
  /** Fotoğrafta aranan şey */
  brief: string;
  /** Oyuncunun fotoğrafla birlikte yazdığı bilgi */
  claim: string;
  /** Mekanın haritadaki konumu */
  lat: number;
  lng: number;
};

/** Sunucuda yapay zeka anahtarı var mı? Yoksa arayüz demo seçimini gösterir. */
export async function isLive(): Promise<boolean> {
  const res = await fetch("/api/inspect");
  if (!res.ok) throw new Error("Sunucuya ulaşılamadı, sayfayı yenile");
  return (await res.json()).live;
}

/** Telefon fotoğrafını küçültür; yükleme hızlanır, sunucu sınırına takılmaz. */
async function shrink(photo: File): Promise<Blob> {
  const bitmap = await createImageBitmap(photo).catch(() => {
    throw new Error("Bu dosya fotoğraf olarak açılamadı");
  });
  const k = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * k);
  canvas.height = Math.round(bitmap.height * k);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.88));
  if (!blob) throw new Error("Fotoğraf hazırlanamadı");
  return blob;
}

const locateDevice = () =>
  new Promise<GeolocationCoordinates | null>((done) => {
    if (!navigator.geolocation) return done(null);
    navigator.geolocation.getCurrentPosition((p) => done(p.coords), () => done(null), { enableHighAccuracy: true, timeout: 10_000 });
  });

/** Fotoğrafı sunucudaki yapay zekaya inceletir. */
export async function inspect(e: Evidence): Promise<Verdict> {
  const [photo, device] = await Promise.all([shrink(e.photo), locateDevice()]);
  const form = new FormData();
  form.set("photo", photo, "photo.jpg");
  for (const key of ["name", "street", "brief", "claim"] as const) form.set(key, e[key]);
  form.set("lat", String(e.lat));
  form.set("lng", String(e.lng));
  if (device) {
    form.set("deviceLat", String(device.latitude));
    form.set("deviceLng", String(device.longitude));
    form.set("accuracy", String(device.accuracy));
  }
  const res = await fetch("/api/inspect", { method: "POST", body: form });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error ?? "İnceleme tamamlanamadı, tekrar dene");
  return data;
}

export type DemoCase = "real" | "unknown" | "elsewhere" | "screen";

/** DEMO: sunucuda anahtar yokken puanları `demo` seçiminden üretir, fotoğrafa bakmaz. */
export function inspectDemo(photo: File, webRefs: number, demo: DemoCase): Verdict {
  const jitter = photo.size % 8;
  const constraint = 89 + jitter;
  const place = demo === "elsewhere" ? 11 + jitter : 90 + ((photo.size >> 2) % 8);
  const truth = demo === "screen" ? 14 + jitter : 88 + ((photo.size >> 3) % 9);
  return { constraint, place, truth, webRefs: demo === "unknown" ? 0 : webRefs, score: scoreOf(constraint, place, truth) };
}
