import { getAddress, isAddress, isHex, verifyMessage } from "viem";
import { changePlayer } from "@/lib/db";
import { loginMessage } from "@/lib/game";
import { fail, newGuest, openLogin, random, readSession } from "@/lib/session";

/** Cüzdanı oturuma bağlar: imza, adresin sahibinden gelmeli. */
export async function POST(request: Request) {
  const session = await readSession();
  if (!session) return fail(401, "Oturum bulunamadı, sayfayı yenile");
  const body = await request.json().catch(() => null);
  if (!isAddress(body?.address)) return fail(400, "Cüzdan adresi geçersiz");

  const address = getAddress(body.address);
  if (body.signature === undefined && openLogin()) {
    if (!(await changePlayer(session, address, random(16)))) return fail(409, "Hesap eklenemedi, tekrar dene");
    return Response.json({ wallet: address });
  }
  if (!isHex(body.signature)) return fail(400, "İmza eksik");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
  const valid = await verifyMessage({ address, message: loginMessage(host, address, session.nonce), signature: body.signature }).catch(() => false);
  if (!valid) return fail(401, "Cüzdan imzası doğrulanamadı");
  if (!(await changePlayer(session, address, random(16)))) return fail(409, "Kodun süresi geçti, tekrar dene");
  return Response.json({ wallet: address });
}

/** Cüzdanı oturumdan ayırır. */
export async function DELETE() {
  const session = await readSession();
  if (session) await changePlayer(session, newGuest(), random(16));
  return Response.json({ wallet: null });
}
