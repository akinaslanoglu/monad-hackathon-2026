"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { type FormEvent, useState } from "react";
import { formatEther, isAddress, parseEther } from "viem";
import { useBalance, useDisconnect } from "wagmi";
import { activeChain, explorer } from "@/lib/config";
import type { Accounts } from "@/lib/game";
import { call, useGame, useRefreshGame } from "@/lib/store";
import { short } from "@/lib/vibe";
import { Button, CategoryIcon, Empty, Field, PanelHeader, inputClass } from "./ui";

const mon = (wei?: bigint) => (wei === undefined ? "…" : Number(formatEther(wei)).toLocaleString("tr-TR", { maximumFractionDigits: 2 }));
const useMon = (address: `0x${string}` | null) =>
  useBalance({ address: address ?? undefined, chainId: activeChain.id, query: { enabled: !!address, refetchInterval: 4000 } }).data?.value;
const messageOf = (e: Error) =>
  /rejected|denied/i.test(e.message) ? "MetaMask’ta reddedildi" : ("shortMessage" in e && typeof e.shortMessage === "string" ? e.shortMessage : e.message).slice(0, 160);

const post = (body?: unknown): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });

/** Cüzdan adresi yapıştırılır; MetaMask'a bağlanmak gerekmez. */
function AddWallet() {
  const refresh = useRefreshGame();
  const [address, setAddress] = useState("");
  const value = address.trim();
  const add = useMutation({
    mutationFn: async () => {
      await call("/api/session", post({ address: value }));
      await call("/api/accounts", post());
    },
    onSettled: refresh,
  });
  return (
    <form className="mx-5 rounded-2xl border border-line bg-surface p-4" onSubmit={(e: FormEvent) => { e.preventDefault(); add.mutate(); }}>
      <Field label="Ödüllerin geleceği cüzdan adresi">
        <input className={`${inputClass} font-mono`} placeholder="0x…" autoComplete="off" spellCheck={false} value={address} onChange={(e) => setAddress(e.target.value)} />
      </Field>
      {value && !isAddress(value) && <p className="mt-2 text-[13px] leading-5 text-bad">Adres 0x ile başlar ve 42 karakterdir</p>}
      <Button type="submit" className="mt-3 w-full" disabled={!isAddress(value) || add.isPending}>{add.isPending ? "Ekleniyor" : "Hesabımı ekle"}</Button>
      {add.error && <p role="alert" className="mt-2 text-[13px] text-bad">{messageOf(add.error)}</p>}
    </form>
  );
}

function MyBalance({ wallet }: { wallet: `0x${string}` }) {
  const refresh = useRefreshGame();
  const { mutate: disconnect } = useDisconnect();
  const balance = useMon(wallet);
  const leave = useMutation({ mutationFn: () => call("/api/session", { method: "DELETE" }), onSuccess: () => disconnect(), onSettled: refresh });
  return (
    <section className="mx-5 rounded-2xl bg-tq-deep p-4 text-white">
      <h2 className="text-[13px] leading-5 text-white/85">Bakiyen</h2>
      <p className="mt-1 text-[32px] font-medium leading-10 tabular-nums">{mon(balance)} MON</p>
      <p className="flex items-center justify-between gap-3 text-[13px] leading-5 text-white/85">
        <span className="font-mono">{short(wallet)}</span>
        <button type="button" className="underline focus-visible:outline-white" disabled={leave.isPending} onClick={() => leave.mutate()}>Hesabı değiştir</button>
      </p>
    </section>
  );
}

function OpenBank() {
  const refresh = useRefreshGame();
  const open = useMutation({ mutationFn: () => call("/api/accounts", post()), onSettled: refresh });
  return (
    <div className="px-5 pt-3">
      <Button kind="quiet" className="w-full" disabled={open.isPending} onClick={() => open.mutate()}>Ödül ödemelerini aç</Button>
      {open.error && <p role="alert" className="mt-2 text-[13px] text-bad">{messageOf(open.error)}</p>}
    </div>
  );
}

/** Yalnızca ödül parası yokken görünür. */
function Funding({ bank, empty }: { bank: `0x${string}`; empty: boolean }) {
  const balance = useMon(bank);
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  if (balance === undefined || (balance >= parseEther("1") && !empty)) return null;
  return (
    <section className="mx-5 mt-3 rounded-2xl border border-line bg-surface p-4">
      <h2 className="text-[15px] font-medium leading-5">Ödül parasını yükle</h2>
      <p className="mt-1 text-[13px] leading-5 text-soft">MetaMask’ta Monad Testnet’i seç ve bu adrese 30 test MON gönder. Gelince bu kutu kaybolur.</p>
      <p className="mt-3 break-all font-mono text-[13px] leading-5">{bank}</p>
      <Button kind="quiet" className="mt-3 w-full" onClick={() => navigator.clipboard.writeText(bank).then(() => setCopied("yes"), () => setCopied("no"))}>
        <span aria-live="polite">{copied === "yes" ? "Kopyalandı" : copied === "no" ? "Kopyalanamadı, adresi seçip kopyala" : "Adresi kopyala"}</span>
      </Button>
    </section>
  );
}

const Heading = ({ children }: { children: string }) => <h2 className="px-5 pb-2 pt-6 text-[15px] font-medium">{children}</h2>;

export function AccountsBoard({ onOpen }: { onOpen: (venueId: string) => void }) {
  const game = useGame().data;
  const { data, error } = useQuery({ queryKey: ["game", "accounts"], queryFn: () => call<Accounts>("/api/accounts"), refetchInterval: 3000, enabled: !!game });

  return (
    <div className="pb-6">
      <PanelHeader title="Hesaplar">Fotoğrafın onaylanınca ödülün cüzdanına kendiliğinden gelir</PanelHeader>
      {game && (game.wallet ? <MyBalance wallet={game.wallet as `0x${string}`} /> : game.openLogin ? <AddWallet /> : <div className="px-5"><Empty>Cüzdanını bağlayıp doğrula</Empty></div>)}
      {game?.openLogin && (game.bank ? <Funding bank={game.bank} empty={game.bankEmpty} /> : game.wallet && <OpenBank />)}
      {error && <p role="alert" className="px-5 pt-4 text-[13px] text-bad">{error.message}</p>}
      {data && (
        <>
          <Heading>Kullanıcılar</Heading>
          {data.users.length === 0 ? (
            <div className="px-5"><Empty>Cüzdanını ekleyen herkes burada görünür</Empty></div>
          ) : (
            <ul className="border-t border-line">
              {data.users.map((u) => (
                <li key={u.wallet} className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium leading-5">{u.name}{u.me && " (sen)"}</span>
                    <span className="block text-[13px] leading-5 text-soft">{u.approved} fotoğrafı onaylandı</span>
                  </span>
                  <span className="shrink-0 text-sm font-medium tabular-nums text-tq-deep">{u.paid} MON kazandı</span>
                </li>
              ))}
            </ul>
          )}

          <Heading>Son ödemeler</Heading>
          {data.payments.length === 0 ? (
            <div className="px-5"><Empty>Onaylanan ilk ödül burada görünecek</Empty></div>
          ) : (
            <ul className="border-t border-line">
              {data.payments.map((p) => (
                <li key={p.id} className="border-b border-line">
                  <a href={explorer("tx", p.tx)} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-3 px-5 py-3 transition-colors duration-150 hover:bg-raised">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium leading-5">{p.to}</span>
                      <span className="block truncate text-[13px] leading-5 text-soft">{p.venue} · {p.title}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 text-sm font-medium tabular-nums text-tq-deep">
                      {p.reward} MON <ExternalLink size={14} strokeWidth={1.75} className="text-faint" aria-hidden />
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}

          <Heading>İşletmeler</Heading>
          <ul className="border-t border-line">
            {data.businesses.map((b) => (
              <li key={b.id} className="border-b border-line">
                <button type="button" onClick={() => onOpen(b.id)} className="flex w-full items-center gap-3 px-5 py-3 text-left transition-colors duration-150 hover:bg-raised">
                  <span className="shrink-0 text-tq"><CategoryIcon category={b.category} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium leading-5">{b.name}</span>
                    <span className="block text-[13px] leading-5 text-soft">{b.approved} onaylı fotoğraf</span>
                  </span>
                  <span className="shrink-0 text-sm tabular-nums">{b.paid} MON</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
