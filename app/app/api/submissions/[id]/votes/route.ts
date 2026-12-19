import { after } from "next/server";
import { settlePayouts } from "@/lib/bank";
import { castVote, getSubmission } from "@/lib/db";
import { toView } from "@/lib/game";
import { canVote, fail, random, readSession } from "@/lib/session";
import { demoMode } from "@/lib/vlm";

export async function POST(request: Request, ctx: RouteContext<"/api/submissions/[id]/votes">) {
  const session = await readSession();
  if (!session || !canVote(session.player)) return fail(401, "Oy vermek için önce Hesaplar’dan cüzdanını ekle");
  const { player } = session;
  const id = Number((await ctx.params).id);
  const body = await request.json().catch(() => null);
  if (!Number.isSafeInteger(id) || typeof body?.yes !== "boolean") return fail(400, "Oy eksik");

  const submission = await getSubmission(id, player);
  if (!submission) return fail(404, "Gönderim bulunamadı");
  const mine = submission.player === player;

  // Demo düğmesi: tek kişiyle akışı göstermek için. Yalnızca DEMO_MODE=1 iken açıktır.
  const demo = body.demo === true;
  if (demo && (!demoMode() || !mine)) return fail(403, "Demo oyu bu sunucuda kapalı");
  if (!demo && mine) return fail(403, "Kendi kanıtına oy veremezsin");
  if (submission.stage !== "peers") return fail(409, "Oylama bitti");
  if (!(await castVote(id, demo ? `demo:${random(8)}` : player, body.yes))) return fail(409, "Bu kanıta zaten oy verdin");
  after(settlePayouts);
  return Response.json(toView((await getSubmission(id, player))!, player));
}
