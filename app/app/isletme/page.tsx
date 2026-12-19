"use client";

import { useState } from "react";
import { BusinessDesk, RewardFund } from "@/components/Business";
import { Empty, Field, inputClass } from "@/components/ui";
import { useGame } from "@/lib/store";

export default function BusinessPage() {
  const { data: game, error } = useGame();
  const [venueId, setVenueId] = useState("");
  const venue = game?.venues.find((v) => v.id === venueId);

  return (
    <main className="min-h-dvh bg-page">
      <div className="mx-auto max-w-[960px] px-5 py-8">
        <h1 className="text-2xl font-medium leading-8">GeoSnap işletme</h1>
        <p className="mt-1 text-sm leading-5 text-soft">Müşterinin indirim kodunu kullan, yeni indirim yayınla, kapak görselini değiştir</p>
        {error && <p role="alert" className="mt-4 text-[13px] text-bad">{error.message}</p>}
        {!game ? (
          !error && <p className="mt-6 text-sm text-soft">Yükleniyor</p>
        ) : !game.openLogin ? (
          <div className="mt-6"><Empty>İşletme girişi bu sunucuda kapalı</Empty></div>
        ) : (
          <>
            <div className="my-6 max-w-[400px]">
              <Field label="İşletmen">
                <select className={inputClass} value={venueId} onChange={(e) => setVenueId(e.target.value)}>
                  <option value="">Seç</option>
                  {game.venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
              </Field>
            </div>
            {venue && <BusinessDesk key={venue.id} venue={venue} />}
            <div className="mt-5"><RewardFund /></div>
          </>
        )}
      </div>
    </main>
  );
}
