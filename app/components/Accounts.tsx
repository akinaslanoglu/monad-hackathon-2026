"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";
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
    <form className="rounded-2xl border border-line bg-surface p-5" onSubmit={(e: FormEvent) => { e.preventDefault(); add.mutate(); }}>
      <Field label="Ödüllerin geleceği cüzdan adresi">
        <input className={`${inputClass} font-mono`} placeholder="0x…" autoComplete="off" spellCheck={false} value={address} onChange={(e) => setAddress(e.target.value)} />
      </Field>
      {value && !isAddress(value) && <p className="mt-2 text-[13px] leading-5 text-bad">Adres 0x ile başlar ve 42 karakterdir</p>}
      <Button type="submit" className="mt-3 w-full" disabled={!isAddress(value) || add.isPending}>{add.isPending ? "Ekleniyor" : "Hesabımı ekle"}</Button>
      {add.error && <p role="alert" className="mt-2 text-[13px] text-bad">{messageOf(add.error)}</p>}
    </form>
  );
}

function MyBalance({ wallet, waiting }: { wallet: `0x${string}`; /** Onaylanmış ama henüz ödenmemiş */ waiting: bigint }) {
  const refresh = useRefreshGame();
  const { mutate: disconnect } = useDisconnect();
  const balance = useMon(wallet);
  const leave = useMutation({ mutationFn: () => call("/api/session", { method: "DELETE" }), onSuccess: () => disconnect(), onSettled: refresh });
  return (
    <section className="rounded-2xl bg-tq-deep p-6 text-white">
      <h2 className="text-sm leading-5 text-white/85">Bakiyen</h2>
      <p className="mt-1 text-[48px] font-medium leading-[56px] tabular-nums">{mon(balance)} MON</p>
      {waiting > 0n && <p role="status" className="text-sm font-medium leading-5 tabular-nums">{mon(waiting)} MON onaylandı, ödenmeyi bekliyor</p>}
      <p className="mt-4 flex items-center justify-between gap-3 text-sm leading-5 text-white/85">
        <span className="font-mono">{short(wallet)}</span>
        <button type="button" className="underline focus-visible:outline-white" disabled={leave.isPending} onClick={() => leave.mutate()}>Hesabı değiştir</button>
      </p>
    </section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-lg font-medium">{title}</h2>
      {children}
    </section>
  );
}

const list = "divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface";
const row = "flex w-full items-center justify-between gap-4 px-5 py-4 text-left";

export function AccountsBoard({ onOpen }: { onOpen: (venueId: string) => void }) {
  const game = useGame().data;
  const { data, error } = useQuery({ queryKey: ["game", "accounts"], queryFn: () => call<Accounts>("/api/accounts"), refetchInterval: 3000, enabled: !!game });

  const waiting = (game?.submissions ?? [])
    .filter((s) => s.mine && s.stage === "approved" && !s.paidTx && s.wallet?.toLowerCase() === game?.wallet?.toLowerCase())
    .reduce((sum, s) => sum + parseEther(s.reward), 0n);

  return (
    <>
      <PanelHeader title="Hesaplar">Fotoğrafın onaylanınca ödülün cüzdanına kendiliğinden gelir</PanelHeader>
      <div className="grid items-start gap-8 px-5 pb-8 md:px-8 lg:grid-cols-2">
        <div className="space-y-8">
          {game && (game.wallet ? <MyBalance wallet={game.wallet as `0x${string}`} waiting={waiting} /> : game.openLogin ? <AddWallet /> : <Empty>Cüzdanını bağlayıp doğrula</Empty>)}
          {error && <p role="alert" className="text-sm text-bad">{error.message}</p>}
          {data && (
            <Section title="Son ödemeler">
              {data.payments.length === 0 ? (
                <Empty>Cüzdanlara giden ödüller burada görünecek</Empty>
              ) : (
                <ul className={list}>
                  {data.payments.map((p) => (
                    <li key={p.id}>
                      <a href={explorer("tx", p.tx)} target="_blank" rel="noreferrer" className={`${row} transition-colors duration-150 hover:bg-raised`}>
                        <span className="min-w-0">
                          <span className="block truncate text-[15px] font-medium leading-6">{p.to}</span>
                          <span className="block truncate text-sm leading-5 text-soft">{p.venue} · {p.title}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2 text-[15px] font-medium tabular-nums text-tq-deep">
                          {p.reward} MON <ExternalLink size={16} strokeWidth={1.75} className="text-faint" aria-hidden />
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          )}
        </div>
        {data && (
          <div className="space-y-8">
            <Section title="Kullanıcılar">
              {data.users.length === 0 ? (
                <Empty>Cüzdanını ekleyen herkes burada görünür</Empty>
              ) : (
                <ul className={list}>
                  {data.users.map((u) => (
                    <li key={u.wallet} className={row}>
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-medium leading-6">{u.name}{u.me && " (sen)"}</span>
                        <span className="block text-sm leading-5 text-soft">{u.approved} fotoğrafı onaylandı</span>
                      </span>
                      <span className="shrink-0 text-[15px] font-medium tabular-nums text-tq-deep">{u.paid} MON kazandı</span>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
            <Section title="İşletmeler">
              <ul className={list}>
                {data.businesses.map((b) => (
                  <li key={b.id}>
                    <button type="button" onClick={() => onOpen(b.id)} className={`${row} transition-colors duration-150 hover:bg-raised`}>
                      <span className="shrink-0 text-tq"><CategoryIcon category={b.category} size={20} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-medium leading-6">{b.name}</span>
                        <span className="block text-sm leading-5 text-soft">{b.approved} onaylı fotoğraf</span>
                      </span>
                      <span className="shrink-0 text-[15px] tabular-nums">{b.paid} MON</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Section>
          </div>
        )}
      </div>
    </>
  );
}
