import { refuseManage } from "@/lib/business";
import { spendCoupon } from "@/lib/db";
import { fail } from "@/lib/session";

/** Kasada: müşterinin kodu bu mekana aitse bir kez geçer. */
export async function POST(request: Request, ctx: RouteContext<"/api/venues/[id]/coupons">) {
  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const code = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
  if (!code) return fail(400, "Kodu yaz");
  const refused = await refuseManage(id);
  if (refused) return refused;
  const title = await spendCoupon(id, code);
  return title ? Response.json({ title }) : fail(404, "Kod bu mekana ait değil ya da daha önce kullanıldı");
}
