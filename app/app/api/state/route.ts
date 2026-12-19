import { busyKeys, listSubmissions } from "@/lib/db";
import { type GameState, replay } from "@/lib/game";
import { canPlay, ensureSession, isWallet } from "@/lib/session";
import { demoMode, vlmEnabled } from "@/lib/vlm";

/** Arayüz bunu birkaç saniyede bir okur: herkes aynı mekanları, kanıtları ve puanları görür. */
export async function GET() {
  const { player, nonce } = await ensureSession();
  const [rows, busy] = await Promise.all([listSubmissions(player), busyKeys()]);
  const state: GameState = {
    ...replay(rows, player),
    busy,
    live: vlmEnabled(),
    demo: demoMode(),
    wallet: isWallet(player) ? player : null,
    canPlay: canPlay(player),
    nonce,
  };
  return Response.json(state, { headers: { "Cache-Control": "no-store" } });
}
