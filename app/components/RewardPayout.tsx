"use client";

import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { formatEther, parseEther } from "viem";
import { useBalance, useConnection, usePublicClient, useSendTransaction } from "wagmi";
import { activeChain, explorer } from "@/lib/config";
import { type Submission, useGame } from "@/lib/store";
import { Button } from "./ui";

const mon = (wei?: bigint) =>
  wei === undefined ? "…" : Number(formatEther(wei)).toLocaleString("tr-TR", { maximumFractionDigits: 4 });
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

function useMon(address?: `0x${string}`) {
  return useBalance({ address, chainId: activeChain.id, query: { enabled: !!address, refetchInterval: 3000 } }).data?.value;
}

type Props = { submission: Submission; onPaid: (tx: `0x${string}`) => Promise<void> };

/** Ana banka açıksa ödül kendiliğinden gelir, değilse görev sahibi elle öder. */
export function RewardPayout(props: Props) {
  const { data } = useGame();
  if (!data) return null;
  return data.bank ? <BankPayout submission={props.submission} empty={data.bankEmpty} verified={data.wallet} /> : <ManualPayout {...props} />;
}

function BankPayout({ submission: s, empty, verified }: { submission: Submission; empty: boolean; verified: string | null }) {
  const balance = useMon(s.wallet);
  if (!s.wallet) return <p className="rounded-xl bg-raised p-3 text-[13px] leading-5 text-soft">Kanıt gönderilirken cüzdan bağlı değildi, ödül adresi yok.</p>;
  const txUrl = s.paidTx ? explorer("tx", s.paidTx) : undefined;
  const ready = !s.mine || verified?.toLowerCase() === s.wallet.toLowerCase();
  return (
    <div className="space-y-2 rounded-xl border border-line p-3">
      <p role="status" className="text-sm font-medium leading-5 text-tq-deep">
        {s.paidTx ? `${s.reward} MON hesabına geçti` : !ready ? "Ödülünü almak için cüzdanını doğrula" : empty ? `${s.reward} MON onaylandı, ödenmeyi bekliyor` : `${s.reward} MON hesabına gönderiliyor…`}
      </p>
      <p className="flex justify-between gap-3 text-[13px] leading-5 text-soft">
        <span>Bakiye <span className="font-mono">{short(s.wallet)}</span></span>
        <span className="tabular-nums">{mon(balance)} MON</span>
      </p>
      {txUrl && (
        <a href={txUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[13px] underline">
          İşlemi Monad explorer’da gör <ExternalLink size={12} aria-hidden />
        </a>
      )}
    </div>
  );
}

/**
 * Onaylanan kanıtın ödülünü gerçek MON olarak gönderir.
 * Görev sahibi kendi cüzdanından onaylar; iki bakiye de canlı güncellenir.
 */
function ManualPayout({ submission: s, onPaid }: Props) {
  const { address, chainId } = useConnection();
  const client = usePublicClient({ chainId: activeChain.id });
  const send = useSendTransaction();
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Gönderilen ama sunucuya henüz yazılmamış işlem: ikinci kez ödenmesin */
  const [sentTx, setSentTx] = useState<`0x${string}`>();
  const tx = s.paidTx ?? sentTx;
  const solverBalance = useMon(s.wallet);
  const payerBalance = useMon(address);

  const solverIsPayer = !!address && !!s.wallet && address.toLowerCase() === s.wallet.toLowerCase();
  const wrongChain = !!address && chainId !== activeChain.id;

  async function pay() {
    if (!s.wallet) return;
    setBusy(true);
    setStatus("MetaMask’ta onay bekleniyor…");
    try {
      const hash = await send.mutateAsync({ to: s.wallet, value: parseEther(s.reward), chainId: activeChain.id });
      setSentTx(hash);
      setStatus("Monad’a gönderildi, onaylanıyor…");
      const t0 = performance.now();
      const receipt = await client!.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") {
        setSentTx(undefined);
        throw new Error("İşlem Monad’da başarısız oldu");
      }
      const seconds = ((performance.now() - t0) / 1000).toFixed(1);
      setStatus(`Onaylandı (${seconds} sn)`);
      await onPaid(hash);
    } catch (e) {
      const msg = e instanceof Error ? ((e as { shortMessage?: string }).shortMessage ?? e.message) : String(e);
      setStatus(/rejected|denied/i.test(msg) ? "Ödeme MetaMask’ta reddedildi" : `Hata: ${msg}`);
    } finally {
      setBusy(false);
    }
  }

  if (!s.wallet) {
    return <p className="rounded-xl bg-raised p-3 text-[13px] leading-5 text-soft">Kanıt gönderilirken cüzdan bağlı değildi, ödül adresi yok.</p>;
  }

  const txUrl = tx ? explorer("tx", tx) : undefined;

  return (
    <div className="space-y-3 rounded-xl border border-line p-3">
      <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-[13px] leading-5">
        <dt className="text-soft">
          Ödülü alan <span className="font-mono">{short(s.wallet)}</span>
        </dt>
        <dd className="text-right font-medium tabular-nums text-tq-deep">{mon(solverBalance)} MON</dd>
        {address && !solverIsPayer && (
          <>
            <dt className="text-soft">
              Ödeyen (sen) <span className="font-mono">{short(address)}</span>
            </dt>
            <dd className="text-right tabular-nums">{mon(payerBalance)} MON</dd>
          </>
        )}
      </dl>

      {tx ? (
        <p className="text-sm leading-5">
          <span className="font-medium text-tq-deep">{s.reward} MON gönderildi.</span>{" "}
          {txUrl && (
            <a href={txUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[13px] underline">
              İşlemi Monad explorer’da gör <ExternalLink size={12} aria-hidden />
            </a>
          )}
        </p>
      ) : !address ? (
        <p className="text-[13px] leading-5 text-soft">Ödülü göndermek için görev sahibinin cüzdanını bağla.</p>
      ) : solverIsPayer ? (
        <p className="text-[13px] leading-5 text-soft">
          Ödül bu cüzdana gelecek. Görev sahibi ödesin diye MetaMask’ta görev sahibinin hesabına geç.
        </p>
      ) : (
        <Button className="h-11 w-full" disabled={busy || wrongChain} onClick={pay}>
          {wrongChain ? "Önce Monad Testnet’e geç" : busy ? "Gönderiliyor…" : `${s.reward} MON ödülü gönder`}
        </Button>
      )}
      {status && <p role="status" className="text-center text-xs text-soft">{status}</p>}
    </div>
  );
}
