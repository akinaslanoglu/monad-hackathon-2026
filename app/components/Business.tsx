"use client";

import { useMutation } from "@tanstack/react-query";
import { ImagePlus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { formatEther } from "viem";
import { useBalance } from "wagmi";
import { activeChain } from "@/lib/config";
import { shrink } from "@/lib/photo";
import { call, json, useGame, useRefreshGame } from "@/lib/store";
import type { Venue } from "@/lib/venues";
import { VenuePhoto } from "./PhotoScene";
import { Button, Empty, Field, inputClass } from "./ui";

const card = "rounded-2xl border border-line bg-surface p-5";

/** İşletmenin kendi ekranı: müşteri arayüzünde görünmez, /isletme adresindedir. */
export function BusinessDesk({ venue }: { venue: Venue }) {
  return (
    <div className="grid items-start gap-5 md:grid-cols-2">
      <CodeCheck venueId={venue.id} />
      <OfferForm venueId={venue.id} />
      <Cover venue={venue} />
    </div>
  );
}

/** Ödüllerin çıktığı hesap. Kullanıcı ekranlarında görünmez. */
export function RewardFund() {
  const game = useGame().data;
  const refresh = useRefreshGame();
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const bank = game?.bank ?? undefined;
  const balance = useBalance({ address: bank, chainId: activeChain.id, query: { enabled: !!bank, refetchInterval: 4000 } }).data?.value;
  const open = useMutation({ mutationFn: () => call("/api/accounts", { method: "POST" }), onSettled: refresh });
  return (
    <section aria-labelledby="fund" className={card}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="fund" className="text-[15px] font-medium">Ödül kasası</h2>
        {bank && <p className="text-[15px] font-medium tabular-nums text-tq-deep">{balance === undefined ? "…" : Number(formatEther(balance)).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} MON</p>}
      </div>
      {bank ? (
        <>
          <p className="mt-1 text-[13px] leading-5 text-soft">Onaylanan ödüller buradan ödenir. MetaMask’ta Monad Testnet’teyken bu adrese test MON gönder</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span className="min-w-0 break-all font-mono text-[13px] leading-5">{bank}</span>
            <Button kind="quiet" onClick={() => navigator.clipboard.writeText(bank).then(() => setCopied("yes"), () => setCopied("no"))}>
              <span aria-live="polite">{copied === "yes" ? "Kopyalandı" : copied === "no" ? "Kopyalanamadı" : "Adresi kopyala"}</span>
            </Button>
          </div>
        </>
      ) : (
        <Button kind="quiet" className="mt-3" disabled={open.isPending} onClick={() => open.mutate()}>Kasayı aç</Button>
      )}
      {open.error && <p role="alert" className="mt-2 text-[13px] text-bad">{open.error.message}</p>}
    </section>
  );
}

function CodeCheck({ venueId }: { venueId: string }) {
  const [code, setCode] = useState("");
  const check = useMutation({
    mutationFn: () => call<{ title: string }>(`/api/venues/${venueId}/coupons`, json({ code })),
    onSuccess: () => setCode(""),
  });
  return (
    <section aria-labelledby="check" className={card}>
      <h2 id="check" className="text-[15px] font-medium">Müşterinin kodunu kullan</h2>
      <form className="mt-3 space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); check.mutate(); }}>
        <Field label="Kod">
          <input required maxLength={12} className={`${inputClass} uppercase`} value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" />
        </Field>
        <Button type="submit" className="w-full" disabled={!code.trim() || check.isPending}>Kodu kullan</Button>
        {check.error && <p role="alert" className="text-[13px] text-bad">{check.error.message}</p>}
        {check.data && <p role="status" className="text-[13px] font-medium text-tq-deep">Kod geçerli: {check.data.title}</p>}
      </form>
    </section>
  );
}

function OfferForm({ venueId }: { venueId: string }) {
  const refresh = useRefreshGame();
  const offers = useGame().data?.offers.filter((o) => o.venueId === venueId) ?? [];
  const [title, setTitle] = useState("");
  const [cost, setCost] = useState("30");
  const add = useMutation({
    mutationFn: () => call("/api/offers", json({ venueId, title, cost: Number(cost) })),
    onSuccess: () => setTitle(""),
    onSettled: refresh,
  });
  return (
    <section aria-labelledby="discounts" className={card}>
      <h2 id="discounts" className="text-[15px] font-medium">İndirimlerin</h2>
      {offers.length === 0 ? (
        <div className="mt-3"><Empty>Henüz indirim yok</Empty></div>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {offers.map((o) => (
            <li key={o.id} className="flex justify-between gap-3 py-2 text-sm leading-5">
              <span className="min-w-0 break-words">{o.title}</span>
              <span className="shrink-0 tabular-nums text-soft">{o.cost} puan</span>
            </li>
          ))}
        </ul>
      )}
      <form className="mt-4 space-y-3 border-t border-line pt-4" onSubmit={(e: FormEvent) => { e.preventDefault(); add.mutate(); }}>
        <Field label="Yeni indirim">
          <input required maxLength={60} className={inputClass} placeholder="Örn. çorbada %10 indirim" value={title} onChange={(e) => setTitle(e.target.value)} autoComplete="off" />
        </Field>
        <Field label="Kaç puan?">
          <input required inputMode="numeric" pattern="[0-9]+" className={`${inputClass} tabular-nums`} value={cost} onChange={(e) => setCost(e.target.value)} />
        </Field>
        <Button type="submit" kind="quiet" className="w-full" disabled={!title.trim() || add.isPending}>İndirimi yayınla</Button>
        {add.error && <p role="alert" className="text-[13px] text-bad">{add.error.message}</p>}
      </form>
    </section>
  );
}

function Cover({ venue }: { venue: Venue }) {
  const refresh = useRefreshGame();
  const cover = useGame().data?.covers[venue.id];
  const change = useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData();
      form.set("photo", await shrink(file), "kapak.jpg");
      return call(`/api/venues/${venue.id}/cover`, { method: "POST", body: form });
    },
    onSettled: refresh,
  });
  return (
    <section aria-labelledby="cover" className={`${card} md:col-span-2`}>
      <h2 id="cover" className="text-[15px] font-medium">Kapak görseli</h2>
      <VenuePhoto photo={cover} scene="facade" name={venue.name} alt={`${venue.name} kapak görseli`} className="mt-3 block h-44 w-full rounded-xl" />
      <label className="mt-3 inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-line px-4 text-sm font-medium transition-colors duration-150 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-tq hover:bg-raised">
        <ImagePlus size={16} strokeWidth={1.75} aria-hidden />
        {change.isPending ? "Yükleniyor" : "Kapağı değiştir"}
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          disabled={change.isPending}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) change.mutate(file);
          }}
        />
      </label>
      {change.error && <p role="alert" className="mt-2 text-[13px] text-bad">{change.error.message}</p>}
    </section>
  );
}
