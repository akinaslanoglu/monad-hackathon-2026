/** Yapay zeka yargıcının fotoğrafa verdiği puanlar, 0–100. */
export type Verdict = {
  /** Kısıta uyum: istenen mekan/nesne karede var mı? */
  constraint: number;
  /** Konum: fotoğraftaki yer haritada seçilen noktayla uyuşuyor mu? */
  place: number;
  /** Doğruluk: fotoğraf orada mı çekilmiş, ekrandan ya da internetten mi? */
  truth: number;
  /** İnternette bulunan karşılaştırma fotoğrafı sayısı */
  webRefs: number;
  /** Ödül skoru */
  score: number;
};

export type Stage = "peers" | "approved" | "rejected";

export const PASS_SCORE = 85;
export const FAIL_SCORE = 50;
export const PEERS_NEEDED = 2;

/** Ödeme kararı. İnternette eşleşme yoksa skor ne olursa olsun iki kişinin onayı gerekir. */
export function decide(v: Verdict): Stage {
  if (v.constraint < FAIL_SCORE || v.place < FAIL_SCORE || v.truth < FAIL_SCORE) return "rejected";
  if (v.webRefs === 0 || v.score < PASS_SCORE) return "peers";
  return "approved";
}

export type Evidence = {
  photo: File;
  /** Mekanın haritadaki konumu: ajan fotoğrafı buna göre inceler */
  lat: number;
  lng: number;
  /** Mekan için bilinen internet fotoğrafı sayısı */
  webRefs: number;
};

export type DemoCase = "real" | "unknown" | "elsewhere" | "screen";

/**
 * DEMO: puanlar `demo` seçiminden üretilir, fotoğrafın içeriğine ve konuma bakılmaz.
 * Gerçek ajan bağlanınca yalnızca bu fonksiyon değişecek: Evidence alır, Verdict döner.
 */
export async function inspect(e: Evidence, demo: DemoCase): Promise<Verdict> {
  const jitter = e.photo.size % 8;
  const constraint = 89 + jitter;
  const place = demo === "elsewhere" ? 11 + jitter : 90 + ((e.photo.size >> 2) % 8);
  const truth = demo === "screen" ? 14 + jitter : 88 + ((e.photo.size >> 3) % 9);
  const score = Math.round(constraint * 0.3 + place * 0.3 + truth * 0.4);
  return { constraint, place, truth, webRefs: demo === "unknown" ? 0 : e.webRefs, score };
}
