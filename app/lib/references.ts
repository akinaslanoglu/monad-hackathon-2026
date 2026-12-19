import "server-only";

import type { Photo, Subject } from "./vlm";

// Mekanın internetteki fotoğrafları. Google Places fotoğrafları Google dışı haritayla
// kullanılamadığı için Brave görsel araması kullanılır. Sonuçlar yalnızca inceleme sırasında
// bellekte durur; Brave şartları saklamaya izin vermez.
const ENDPOINT = "https://api.search.brave.com/res/v1/images/search";
const THUMBNAIL_HOST = "imgs.search.brave.com";
const MAX_PHOTOS = 8;
const MAX_BYTES = 1_000_000;
const TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export type Reference = Photo & { page: string; title: string };
type Result = { title?: string; url?: string; thumbnail?: { src?: string } };

const VIEW: Record<Subject["view"], string> = { inside: "iç mekan", outside: "dış cephe tabela", menu: "menü" };

/** Aynı adlı başka şehirdeki mekanlar karışmasın diye aramaya eklenir: [güney, kuzey, batı, doğu] */
const CITIES: Record<string, [number, number, number, number]> = {
  Kayseri: [38.55, 38.9, 35.2, 35.8],
  İstanbul: [40.8, 41.35, 28.4, 29.6],
};
const cityOf = ({ lat, lng }: Subject) => Object.keys(CITIES).find((c) => {
  const [s, n, w, e] = CITIES[c];
  return lat > s && lat < n && lng > w && lng < e;
});

async function load(r: Result): Promise<Reference | null> {
  try {
    const src = new URL(r.thumbnail?.src ?? "");
    if (src.protocol !== "https:" || src.hostname !== THUMBNAIL_HOST || !r.url) return null;
    const res = await fetch(src, { signal: AbortSignal.timeout(8_000), redirect: "error", cache: "no-store" });
    const mediaType = TYPES.find((t) => res.headers.get("content-type")?.startsWith(t));
    if (!res.ok || !mediaType) return null;
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length > MAX_BYTES) return null;
    return { base64: bytes.toString("base64"), mediaType, page: r.url, title: r.title ?? "" };
  } catch {
    return null; // tek bir görsel açılmazsa diğerleriyle devam edilir
  }
}

/** Anahtar yoksa ya da bir şey bulunamazsa boş döner; karar o zaman iki kişiye kalır. */
export async function findReferences(s: Subject): Promise<Reference[]> {
  const key = process.env.BRAVE_SEARCH_API_KEY;
  if (!key) return [];
  const q = [`"${s.name.replaceAll('"', "")}"`, s.street, cityOf(s), VIEW[s.view]].filter(Boolean).join(" ");
  const url = `${ENDPOINT}?${new URLSearchParams({ q, count: "20", country: "TR", search_lang: "tr", spellcheck: "false" })}`;
  const res = await fetch(url, { headers: { Accept: "application/json", "X-Subscription-Token": key }, signal: AbortSignal.timeout(10_000), cache: "no-store" });
  if (!res.ok) throw new Error(`Görsel araması ${res.status} döndü`);
  const { results = [] } = (await res.json()) as { results?: Result[] };
  return (await Promise.all(results.slice(0, MAX_PHOTOS).map(load))).filter((r) => r !== null);
}
