import { redeem } from "@/lib/db";
import { canPlay, fail, readSession } from "@/lib/session";

const REFUSED = {
  missing: [404, "Bu indirim artık yok"],
  open: [409, "Bu indirimin kullanılmamış bir kodu zaten var"],
  points: [409, "Puanın bu indirime yetmiyor"],
} as const;

/** Puanı harcar, kasada gösterilecek kodu verir. */
export async function POST(_request: Request, ctx: RouteContext<"/api/offers/[id]/redeem">) {
  const session = await readSession();
  if (!session || !canPlay(session.player)) return fail(401, "Önce cüzdanını ekle");
  const result = await redeem((await ctx.params).id, session.player);
  if (typeof result === "string") {
    const [status, message] = REFUSED[result];
    return fail(status, message);
  }
  return Response.json(result, { status: 201 });
}
