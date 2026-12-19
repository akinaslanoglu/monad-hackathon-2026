import "server-only";

import { cookies, headers } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { type Session, addSession, findSession } from "./db";
import { vlmEnabled } from "./vlm";

const COOKIE = "geosnap";

export const random = (bytes: number) => randomBytes(bytes).toString("hex");
export const newGuest = () => `guest:${random(8)}`;
export const isWallet = (player: string) => player.startsWith("0x");

/**
 * Misafirler denemesi kolay olsun diye demo modunda oynayabilir. Gerçek incelemede cüzdan şart:
 * misafir kimliği bedavadır, bir kişi kendi kanıtını onaylayabilir.
 */
export function canPlay(player: string): boolean {
  const guests = process.env.ALLOW_GUESTS ? process.env.ALLOW_GUESTS === "1" : !vlmEnabled();
  return isWallet(player) || guests;
}

/** Misafirlere açık sunucuda cüzdan imzasız, yalnızca adresiyle eklenir: ödül zaten o adrese gider. */
export const openLogin = () => process.env.ALLOW_GUESTS === "1";

/** Sunumda gönderen, reddedilen ya da bekleyen fotoğrafını kendisi onaylayabilir. */
export const manualApprove = () => process.env.MANUAL_APPROVE === "1";

/** İki onay iki ayrı hesaptan gelsin: adres eklemenin serbest olduğu sunucuda misafir oy veremez. */
export const canVote = (player: string) => canPlay(player) && (isWallet(player) || !openLogin());

export async function readSession(): Promise<Session | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? findSession(createHash("sha256").update(token).digest("hex")) : null;
}

export async function ensureSession(): Promise<Session> {
  const known = await readSession();
  if (known) return known;
  const token = random(32);
  const session = { tokenHash: createHash("sha256").update(token).digest("hex"), player: newGuest(), nonce: random(16) };
  await addSession(session);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: (await headers()).get("x-forwarded-proto") === "https",
    path: "/",
    maxAge: 30 * 86_400,
  });
  return session;
}

export const fail = (status: number, error: string) => Response.json({ error }, { status });
