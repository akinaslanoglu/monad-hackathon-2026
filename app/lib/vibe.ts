// Etiketler kontrattaki bitmask ile aynı sırada olmalı.
export const TAGS = [
  { bit: 1, emoji: "🔌", label: "Priz var" },
  { bit: 2, emoji: "🔥", label: "Kalabalık" },
  { bit: 4, emoji: "🤫", label: "Sessiz" },
  { bit: 8, emoji: "📶", label: "Wifi iyi" },
  { bit: 16, emoji: "☕", label: "Kahve efsane" },
] as const;

export const PIN_TTL_SEC = 3 * 60 * 60; // pin'ler 3 saatte solar

export const tagEmojis = (tags: number) =>
  TAGS.filter((t) => tags & t.bit).map((t) => t.emoji).join("") || "📍";

export const e6 = (x: number) => Math.round(x * 1e6);
export const fromE6 = (x: number) => x / 1e6;

export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export const ago = (ts: bigint | number) => {
  const s = Math.max(0, Math.floor(Date.now() / 1000) - Number(ts));
  if (s < 60) return `${s} sn önce`;
  if (s < 3600) return `${Math.floor(s / 60)} dk önce`;
  return `${Math.floor(s / 3600)} sa önce`;
};

/** QR içeriği: "pov-venue:<venueId>:<privateKey>" */
export function parseVenueQr(text: string): { venueId: number; key: `0x${string}` } | null {
  const m = text.trim().match(/^pov-venue:(\d+):(0x[0-9a-fA-F]{64})$/);
  return m ? { venueId: Number(m[1]), key: m[2] as `0x${string}` } : null;
}
