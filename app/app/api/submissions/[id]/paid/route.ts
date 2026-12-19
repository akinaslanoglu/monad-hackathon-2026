import { createPublicClient, http, isHash, parseEther } from "viem";
import { activeChain, monadTransport, useLocal } from "@/lib/chain";
import { getSubmission, recordPayment } from "@/lib/db";
import { toView } from "@/lib/game";
import { fail, readSession } from "@/lib/session";

const client = createPublicClient({ chain: activeChain, transport: useLocal ? http() : monadTransport });

/** Ödemeyi kaydeder. Tarayıcının söylediğine güvenilmez: işlem zincirden okunur. */
export async function POST(request: Request, ctx: RouteContext<"/api/submissions/[id]/paid">) {
  const session = await readSession();
  if (!session) return fail(401, "Oturum bulunamadı, sayfayı yenile");
  const id = Number((await ctx.params).id);
  const tx = (await request.json().catch(() => null))?.tx;
  if (!Number.isSafeInteger(id) || !isHash(tx)) return fail(400, "İşlem eksik");

  const submission = await getSubmission(id, session.player);
  if (!submission) return fail(404, "Gönderim bulunamadı");
  if (submission.stage !== "approved" || !submission.wallet) return fail(409, "Bu kanıt ödeme beklemiyor");

  const found = await Promise.all([client.getTransaction({ hash: tx }), client.getTransactionReceipt({ hash: tx })]).catch(() => null);
  if (!found) return fail(404, "İşlem Monad'da henüz görünmüyor, tekrar dene");
  const [sent, receipt] = found;
  const right = receipt.status === "success" && sent.to?.toLowerCase() === submission.wallet.toLowerCase() && sent.value >= parseEther(submission.reward);
  if (!right) return fail(400, "Bu işlem bu ödülün ödemesi değil");
  if (!(await recordPayment(id, tx))) return fail(409, "Bu ödül zaten ödendi ya da işlem başka bir ödülde kullanıldı");
  return Response.json(toView((await getSubmission(id, session.player))!, session.player));
}
