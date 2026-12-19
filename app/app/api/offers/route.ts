import { refuseManage } from "@/lib/business";
import { addOffer } from "@/lib/db";
import { fail, random } from "@/lib/session";

/** İşletme, puanla alınabilecek bir indirim ekler. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const title = typeof body?.title === "string" ? body.title.trim().slice(0, 60) : "";
  const cost = body?.cost;
  if (typeof body?.venueId !== "string" || !title) return fail(400, "İndirimi yaz");
  if (!Number.isSafeInteger(cost) || cost < 1 || cost > 10_000) return fail(400, "Puan 1 ile 10.000 arasında olmalı");
  const refused = await refuseManage(body.venueId);
  if (refused) return refused;
  const offer = { id: random(8), venueId: body.venueId, title, cost };
  await addOffer(offer);
  return Response.json(offer, { status: 201 });
}
