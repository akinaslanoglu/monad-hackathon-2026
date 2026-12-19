import type { VlmResult } from "./verify";

/** Modelin, internetten bulunan bir mekan fotoğrafı için verdiği karar */
export type Match = {
  /** Karşılaştırma fotoğrafının numarası, 1'den başlar */
  photo: number;
  /** Her iki karede de görülen sabit ayrıntılar */
  shared_details: string[];
  /** Oyuncunun fotoğrafı bunun kopyası mı (aynı kare, kırpılmış ya da ekrandan çekilmiş)? */
  same_shot: boolean;
};

export type PhotoJudgement = Omit<VlmResult, "matching_sources"> & { matches: Match[] };

/** Tek bir ortak ayrıntı (ahşap masa gibi) her kafede olabilir. */
export const MIN_SHARED_DETAILS = 2;

/** Eşleşmeleri modelin sözüne göre değil kurala göre sayar. `pages`: karşılaştırma fotoğraflarının sayfaları, sırayla. */
export function toResult({ matches, ...raw }: PhotoJudgement, pages: string[]): VlmResult {
  const real = matches.filter((m) => Number.isInteger(m.photo) && m.photo >= 1 && m.photo <= pages.length);
  // İnternetteki fotoğrafı indirip gönderen de "eşleşir": kopya ödül almamalı.
  const copied = real.some((m) => m.same_shot);
  const same = real.filter((m) => !m.same_shot && new Set(m.shared_details.map((d) => d.trim().toLocaleLowerCase("tr")).filter(Boolean)).size >= MIN_SHARED_DETAILS);
  return {
    ...raw,
    screen_or_copy: raw.screen_or_copy || copied,
    matching_sources: [...new Set(same.map((m) => pages[m.photo - 1]))],
    reason: copied ? "Bu fotoğraf internette zaten var, mekanda kendin çekmelisin" : raw.reason,
  };
}
