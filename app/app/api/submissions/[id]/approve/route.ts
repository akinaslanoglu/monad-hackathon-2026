import { after } from "next/server";
import { settlePayouts } from "@/lib/bank";
import { approveByHand, getSubmission } from "@/lib/db";
import { toView } from "@/lib/game";
import { fail, manualApprove, readSession } from "@/lib/session";

/** Sunum: gönderen, kendi fotoğrafını elle onaylar. Yalnızca MANUAL_APPROVE=1 iken açıktır ve kayda işlenir. Wi-Fi hariç: onu hep iki kullanıcı onaylar. */
export async function POST(_request: Request, ctx: RouteContext<"/api/submissions/[id]/approve">) {
  const session = await readSession();
  if (!session) return fail(401, "Oturum bulunamadı, sayfayı yenile");
  if (!manualApprove()) return fail(403, "Elle onay bu sunucuda kapalı");
  const id = Number((await ctx.params).id);
  if (!Number.isSafeInteger(id)) return fail(400, "Gönderim eksik");
  if (!(await approveByHand(id, session.player))) return fail(409, "Bu görev elle onaylanamaz ya da başka bir fotoğrafla doldu");
  after(settlePayouts);
  return Response.json(toView((await getSubmission(id, session.player))!, session.player));
}
