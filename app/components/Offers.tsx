"use client";

import { useMutation } from "@tanstack/react-query";
import { Ticket } from "lucide-react";
import { call, useGame, useRefreshGame } from "@/lib/store";
import { Button, Empty } from "./ui";

/** Puanla alınan indirimler. İşletme bunları /isletme ekranından yönetir. */
export function Offers({ venueId }: { venueId: string }) {
  const game = useGame().data;
  const refresh = useRefreshGame();
  const redeem = useMutation({ mutationFn: (id: string) => call(`/api/offers/${id}/redeem`, { method: "POST" }), onSettled: refresh });
  if (!game) return null;
  const offers = game.offers.filter((o) => o.venueId === venueId);
  const coupons = game.coupons.filter((c) => c.venueId === venueId && !c.used);

  return (
    <div className="max-w-[560px]">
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
    </div>
  );
}
