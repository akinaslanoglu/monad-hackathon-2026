import { connection } from "next/server";
import { toVerdict } from "@/lib/verify";
import { type Photo, judgePhoto, vlmEnabled } from "@/lib/vlm";

export const maxDuration = 180;

const MAX_BYTES = 4_000_000;

/** Arayüz buna bakıp demo seçimini gösterir ya da gizler. */
export async function GET() {
  await connection(); // build sırasında sabitlenmesin, anahtar çalışma anında okunsun
  return Response.json({ live: vlmEnabled() });
}

const fail = (status: number, error: string) => Response.json({ error }, { status });

function mediaTypeOf(b: Buffer): Photo["mediaType"] | null {
  if (b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
  if (b.subarray(0, 4).toString("hex") === "89504e47") return "image/png";
  if (b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  return null;
}

export async function POST(request: Request) {
  if (!vlmEnabled()) return fail(503, "Yapay zeka bu sunucuda açık değil");
  if (Number(request.headers.get("content-length")) > MAX_BYTES + 10_000) return fail(413, "Fotoğraf çok büyük");

  const form = await request.formData().catch(() => null);
  const photo = form?.get("photo");
  if (!form || !(photo instanceof File)) return fail(400, "Fotoğraf eksik");
  if (photo.size > MAX_BYTES) return fail(413, "Fotoğraf çok büyük");

  const text = (key: string, max: number) => String(form.get(key) ?? "").slice(0, max);
  const num = (key: string) => {
    const v = form.get(key);
    return typeof v === "string" && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null;
  };
  const lat = num("lat");
  const lng = num("lng");
  const name = text("name", 120);
  const brief = text("brief", 300);
  if (lat === null || lng === null || !name || !brief) return fail(400, "Mekan bilgisi eksik");

  const bytes = Buffer.from(await photo.arrayBuffer());
  const mediaType = mediaTypeOf(bytes);
  if (!mediaType) return fail(400, "Bu dosya fotoğraf değil, JPG veya PNG seç");

  const deviceLat = num("deviceLat");
  const deviceLng = num("deviceLng");
  const device = deviceLat === null || deviceLng === null ? null : { lat: deviceLat, lng: deviceLng, accuracy: num("accuracy") ?? 0 };

  try {
    const raw = await judgePhoto(
      { base64: bytes.toString("base64"), mediaType },
      { name, street: text("street", 160), lat, lng, brief, claim: text("claim", 300) },
    );
    return Response.json(toVerdict(raw, { lat, lng }, device));
  } catch (e) {
    console.error("Fotoğraf incelenemedi:", e);
    return fail(502, "Yapay zeka incelemesi tamamlanamadı, tekrar dene");
  }
}
