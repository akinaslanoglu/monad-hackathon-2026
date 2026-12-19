import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { bankState } from "@/lib/bank";
import { createBank, listSubmissions, listUsers } from "@/lib/db";
import { accountsOf } from "@/lib/game";
import { fail, isWallet, openLogin, readSession } from "@/lib/session";

/** Kullanıcılar, işletmeler ve ödemeler. */
export async function GET() {
  const session = await readSession();
  if (!session) return fail(401, "Oturum bulunamadı, sayfayı yenile");
  const [rows, users] = await Promise.all([listSubmissions(session.player), listUsers()]);
  return Response.json(accountsOf(rows, users, session.player), { headers: { "Cache-Control": "no-store" } });
}

/** Ödülleri ödeyen ana hesabı açar. Zaten varsa olduğu gibi kalır. */
export async function POST() {
  const session = await readSession();
  if (!session || !(openLogin() || isWallet(session.player))) return fail(401, "Önce cüzdanını ekle");
  const key = generatePrivateKey();
  await createBank(privateKeyToAccount(key).address, key);
  return Response.json(await bankState());
}
