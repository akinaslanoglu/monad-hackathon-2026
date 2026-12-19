import { getPhoto } from "@/lib/db";
import { fail } from "@/lib/session";

export async function GET(_request: Request, ctx: RouteContext<"/api/photos/[hash]">) {
  const { hash } = await ctx.params;
  const photo = await getPhoto(hash);
  if (!photo) return fail(404, "Fotoğraf bulunamadı");
  return new Response(photo.bytes, {
    headers: { "Content-Type": photo.type, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}
