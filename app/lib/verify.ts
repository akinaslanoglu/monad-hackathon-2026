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
  /** false: yapay zeka kapalıydı, fotoğrafa bakılmadı; puanlar anlamsızdır */
  checked?: boolean;
  /** Bu bilgiyi yapay zeka hiç incelemez, kararı her zaman iki kullanıcı verir */
  byPeople?: boolean;
  /** Yapay zekanın kısa gerekçesi */
  reason?: string;
};

export type Stage = "peers" | "approved" | "rejected";

export const PASS_SCORE = 85;
export const FAIL_SCORE = 50;
export const PEERS_NEEDED = 2;

/**
 * Ödeme kararı. İnternette eşleşme ya da cihaz konumu yoksa skor ne olursa olsun iki kişinin onayı gerekir.
 * `aiApproves`: internette eşleşme aranmaz, yapay zekanın yüksek skoru tek başına yeter. Konum yine şarttır.
 */
export function decide(v: Verdict, aiApproves = false): Stage {
  if (v.checked === false) return "peers";
  if (v.constraint < FAIL_SCORE || v.place < FAIL_SCORE || v.truth < FAIL_SCORE) return "rejected";
  if ((v.webRefs === 0 && !aiApproves) || v.located === false || v.score < PASS_SCORE) return "peers";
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

/** Metre */
export function distance(a: Point, b: Point): number {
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
  // Hata payı mekanı da kapsayan kaba konum ne yakın ne uzak demektir: izin yokmuş gibi davranılır, ödül kendiliğinden çıkmaz.
  const away = device ? distance(device, venue) : 0;
  const near = !!device && away <= NEAR_M + Math.min(Math.max(device.accuracy, 0), NEAR_M);
  const located = near || (!!device && away > NEAR_M + device.accuracy);
  if (located) {
    if (!near) place = Math.min(place, 10);
    // Model başka bir yer gördüyse yakın olmak bunu düzeltmez.
    else if (place >= FAIL_SCORE) place = Math.round((place + 100) / 2);
  }
  return { constraint, place, truth, webRefs: raw.matching_sources.length, score: scoreOf(constraint, place, truth), located, reason: raw.reason };
}

/** Anahtar yokken: puan uydurulmaz, kararı iki kişi verir. */
export const UNCHECKED: Verdict = { constraint: 0, place: 0, truth: 0, webRefs: 0, score: 0, checked: false };

/** Wi-Fi şifresi fotoğrafa bakarak doğrulanamaz: orada bağlanan iki kullanıcı onaylar. */
export const BY_PEOPLE: Verdict = { ...UNCHECKED, byPeople: true };

export type DemoCase = "real" | "unknown" | "elsewhere" | "screen";

/** DEMO: yalnızca DEMO_MODE=1 iken. Puanları `demo` seçiminden üretir, fotoğrafa bakmaz. */
export function inspectDemo(size: number, webRefs: number, demo: DemoCase): Verdict {
  const jitter = size % 8;
  const constraint = 89 + jitter;
  const place = demo === "elsewhere" ? 11 + jitter : 90 + ((size >> 2) % 8);
  const truth = demo === "screen" ? 14 + jitter : 88 + ((size >> 3) % 9);
  return { constraint, place, truth, webRefs: demo === "unknown" ? 0 : webRefs, score: scoreOf(constraint, place, truth) };
}
