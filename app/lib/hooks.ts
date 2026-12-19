"use client";

import { useEffect, useState } from "react";
import { usePublicClient, useReadContract, useWriteContract } from "wagmi";
import { povAbi } from "./abi";
import { POV_ADDRESS } from "./config";

const base = { address: POV_ADDRESS, abi: povAbi } as const;
// Monad blokları çok hızlı: 2 sn'de bir yenilemek yeterince "canlı" hissettirir.
const live = { query: { refetchInterval: 2000 } } as const;

export function useVibeData() {
  const pins = useReadContract({ ...base, functionName: "getPins", ...live });
  const bounties = useReadContract({ ...base, functionName: "getBounties", ...live });
  const venues = useReadContract({ ...base, functionName: "getVenues", ...live });
  const window_ = useReadContract({ ...base, functionName: "challengeWindow" });
  return {
    pins: pins.data ?? [],
    bounties: bounties.data ?? [],
    venues: venues.data ?? [],
    challengeWindow: Number(window_.data ?? 300n),
    error: pins.error ?? bounties.error ?? venues.error,
  };
}

export function useSubmissions(bountyId: number) {
  const r = useReadContract({ ...base, functionName: "getSubmissions", args: [BigInt(bountyId)], ...live });
  return r.data ?? [];
}

export type Pin = ReturnType<typeof useVibeData>["pins"][number];
export type Bounty = ReturnType<typeof useVibeData>["bounties"][number];
export type Venue = ReturnType<typeof useVibeData>["venues"][number];

type TxParams = { functionName: string; args?: readonly unknown[]; value?: bigint };

/** Kontrata yazma + onay bekleme, tek yerde durum mesajıyla. */
export function useTx() {
  const write = useWriteContract();
  const client = usePublicClient();
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(params: TxParams, okMessage = "İşlem onaylandı ✅") {
    setBusy(true);
    setStatus("Cüzdanda onay bekleniyor…");
    try {
      const hash = await write.mutateAsync({ ...base, ...params } as Parameters<typeof write.mutateAsync>[0]);
      setStatus("Monad'a gönderildi, onaylanıyor…");
      const t0 = performance.now();
      await client!.waitForTransactionReceipt({ hash });
      setStatus(`${okMessage} (${((performance.now() - t0) / 1000).toFixed(1)} sn)`);
      return true;
    } catch (e) {
      const msg = e instanceof Error ? (e as { shortMessage?: string }).shortMessage ?? e.message : String(e);
      setStatus(`Hata: ${msg}`);
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { send, status, busy };
}

/** Saniye cinsinden "şimdi"; render'ı saf tutmak için periyodik güncellenir. */
export function useNow(intervalMs = 5000) {
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now() / 1000), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
