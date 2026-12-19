import "server-only";

import { listSubmissions } from "./db";
import { replay } from "./game";
import { fail, openLogin, readSession } from "./session";

/**
 * null: bu kişi mekanın kapağını ve indirimlerini değiştirebilir. İşletme girişi henüz yok:
 * yalnızca ALLOW_GUESTS=1 olan deneme sunucusunda, herkese açıktır.
 */
export async function refuseManage(venueId: string): Promise<Response | null> {
  const session = await readSession();
  if (!session) return fail(401, "Oturum bulunamadı, sayfayı yenile");
  if (!openLogin()) return fail(403, "İşletme girişi bu sunucuda kapalı");
  const { venues } = replay(await listSubmissions(session.player), session.player);
  return venues.some((v) => v.id === venueId) ? null : fail(404, "Mekan bulunamadı");
}
