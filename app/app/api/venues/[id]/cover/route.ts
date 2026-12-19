import { createHash } from "node:crypto";
import { refuseManage } from "@/lib/business";
import { setCover } from "@/lib/db";
import { MAX_IMAGE_BYTES, imageTypeOf } from "@/lib/image";
import { fail } from "@/lib/session";

/** Kapak görseli: görev fotoğraflarından ayrıdır, incelenmez ve ödülü yoktur. */
export async function POST(request: Request, ctx: RouteContext<"/api/venues/[id]/cover">) {
  const { id } = await ctx.params;
  if (Number(request.headers.get("content-length")) > MAX_IMAGE_BYTES + 10_000) return fail(413, "Görsel çok büyük");
  const refused = await refuseManage(id);
  if (refused) return refused;
  const file = (await request.formData().catch(() => null))?.get("photo");
  if (!(file instanceof File)) return fail(400, "Görsel eksik");
  if (file.size > MAX_IMAGE_BYTES) return fail(413, "Görsel çok büyük");
  const bytes = Buffer.from(await file.arrayBuffer());
  const type = imageTypeOf(bytes);
  if (!type) return fail(400, "Bu dosya görsel değil, JPG veya PNG seç");
  const hash = createHash("sha256").update(bytes).digest("hex");
  await setCover(id, { hash, type, bytes });
  return Response.json({ cover: `/api/photos/${hash}` });
}
