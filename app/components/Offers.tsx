"use client";

import { useMutation } from "@tanstack/react-query";
import { Ticket } from "lucide-react";
import { type FormEvent, useState } from "react";
import { call, json, useGame, useRefreshGame } from "@/lib/store";
import { Button, Empty, Field, inputClass } from "./ui";

/** Puanla alınan indirimler ve işletmenin kasası. */
export function Offers({ venueId }: { venueId: string }) {
  const game = useGame().data;
  const refresh = useRefreshGame();
  const redeem = useMutation({ mutationFn: (id: string) => call(`/api/offers/${id}/redeem`, { method: "POST" }), onSettled: refresh });
  if (!game) return null;
  const offers = game.offers.filter((o) => o.venueId === venueId);
  const coupons = game.coupons.filter((c) => c.venueId === venueId && !c.used);

  return (
    <div className="grid items-start gap-6 md:grid-cols-2">
      <section aria-labelledby="offers">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 id="offers" className="text-[15px] font-medium">Puanla indirim</h2>
          <p className="text-[13px] text-soft">Puanın <span className="text-[15px] font-medium tabular-nums text-tq-deep">{game.points}</span></p>
        </div>
        {coupons.map((c) => (
          <div key={c.code} className="mb-3 rounded-2xl bg-tq-deep p-4 text-white">
            <p className="text-[13px] leading-5 text-white/85">{c.title}</p>
            <p className="mt-1 font-plate text-[32px] leading-10">{c.code}</p>
            <p className="text-[13px] leading-5 text-white/85">Bu kodu kasada göster, bir kez geçer</p>
          </div>
        ))}
        {offers.length === 0 ? (
          <Empty>Bu mekan henüz indirim vermiyor</Empty>
        ) : (
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {offers.map((o) => {
              const missing = o.cost - game.points;
              const has = coupons.some((c) => c.offerId === o.id);
              return (
                <li key={o.id} className="flex items-center gap-3 p-4">
                  <Ticket size={18} strokeWidth={1.75} className="shrink-0 text-tq" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-medium leading-5">{o.title}</p>
                    <p className="text-[13px] leading-5 tabular-nums text-soft">{o.cost} puan{!has && missing > 0 && `, ${missing} puan daha gerekli`}</p>
                  </div>
                  <Button className="h-9 shrink-0 px-3" disabled={has || missing > 0 || !game.canPlay || redeem.isPending} onClick={() => redeem.mutate(o.id)}>
                    {has ? "Kodun hazır" : "Kod al"}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
        {redeem.error && <p role="alert" className="mt-2 text-[13px] text-bad">{redeem.error.message}</p>}
        <p className="mt-2 text-[13px] leading-5 text-soft">Her mekanda kazandığın puan burada geçer. Kod alınca puanın düşer, hakimiyetin ve MON’un değişmez.</p>
      </section>
      {game.openLogin && <BusinessDesk venueId={venueId} />}
    </div>
  );
}

function BusinessDesk({ venueId }: { venueId: string }) {
  const refresh = useRefreshGame();
  const [title, setTitle] = useState("");
  const [cost, setCost] = useState("30");
  const [code, setCode] = useState("");
  const add = useMutation({
    mutationFn: () => call("/api/offers", json({ venueId, title, cost: Number(cost) })),
    onSuccess: () => setTitle(""),
    onSettled: refresh,
  });
  const check = useMutation({
    mutationFn: () => call<{ title: string }>(`/api/venues/${venueId}/coupons`, json({ code })),
    onSuccess: () => setCode(""),
    onSettled: refresh,
  });
  return (
    <section aria-labelledby="desk" className="rounded-2xl border border-line bg-surface p-4">
      <h2 id="desk" className="text-[15px] font-medium">İşletme için</h2>
      <form className="mt-3 space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); add.mutate(); }}>
        <Field label="İndirim">
          <input required maxLength={60} className={inputClass} placeholder="Örn. çorbada %10 indirim" value={title} onChange={(e) => setTitle(e.target.value)} autoComplete="off" />
        </Field>
        <Field label="Kaç puan?">
          <input required inputMode="numeric" pattern="[0-9]+" className={`${inputClass} tabular-nums`} value={cost} onChange={(e) => setCost(e.target.value)} />
        </Field>
        <Button type="submit" className="w-full" disabled={!title.trim() || add.isPending}>İndirimi yayınla</Button>
        {add.error && <p role="alert" className="text-[13px] text-bad">{add.error.message}</p>}
      </form>
      <form className="mt-5 border-t border-line pt-4" onSubmit={(e: FormEvent) => { e.preventDefault(); check.mutate(); }}>
        <Field label="Müşterinin kodu">
          <input required maxLength={12} className={`${inputClass} uppercase`} value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" />
        </Field>
        <Button type="submit" kind="quiet" className="mt-3 w-full" disabled={!code.trim() || check.isPending}>Kodu kullan</Button>
        {check.error && <p role="alert" className="mt-2 text-[13px] text-bad">{check.error.message}</p>}
        {check.data && <p role="status" className="mt-2 text-[13px] text-tq-deep">Kod geçerli: {check.data.title}</p>}
      </form>
    </section>
  );
}
