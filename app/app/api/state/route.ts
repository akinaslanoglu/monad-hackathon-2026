import { after } from "next/server";
import { bankState, retryPayouts } from "@/lib/bank";
import { busyKeys, listCoupons, listCovers, listOffers, listSubmissions, pointsOf } from "@/lib/db";
import { type GameState, replay } from "@/lib/game";
import { canPlay, canVote, ensureSession, isWallet, manualApprove, openLogin } from "@/lib/session";
import { demoMode, vlmEnabled } from "@/lib/vlm";

/** Arayüz bunu birkaç saniyede bir okur: herkes aynı mekanları, kanıtları ve puanları görür. */
export async function GET() {
  const { player, nonce } = await ensureSession();
  const [rows, busy, bank, covers, offers, coupons, points] = await Promise.all([
    listSubmissions(player), busyKeys(), bankState(), listCovers(), listOffers(), listCoupons(player), pointsOf(player),
  ]);
  const state: GameState = {
    ...replay(rows, player),
    busy,
    live: vlmEnabled(),
    demo: demoMode(),
    wallet: isWallet(player) ? player : null,
    openLogin: openLogin(),
    manualApprove: manualApprove(),
    covers,
    offers,
    coupons,
    points,
    canPlay: canPlay(player),
    canVote: canVote(player),
    ...bank,
    nonce,
  };
  after(retryPayouts);
  return Response.json(state, { headers: { "Cache-Control": "no-store" } });
}
