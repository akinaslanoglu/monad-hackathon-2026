"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { ConnectButton } from "@/components/ConnectButton";
import { BountyPanel, CreatePanel, Leaderboard, PinPanel } from "@/components/Panels";
import type { LatLng, Selection } from "@/components/VibeMap";
import { POV_ADDRESS, activeChain } from "@/lib/config";
import { useVibeData } from "@/lib/hooks";

// Leaflet tarayıcıda `window` kullanır: sunucu render'ından çıkar.
const VibeMap = dynamic(() => import("@/components/VibeMap"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-zinc-500">Harita yükleniyor…</div>,
});

export default function Home() {
  const data = useVibeData();
  const [selected, setSelected] = useState<Selection>(null);
  const [draft, setDraft] = useState<LatLng | null>(null);
  const [center, setCenter] = useState<LatLng | null>(null);

  function useMyLocation() {
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const here = { lat: p.coords.latitude, lng: p.coords.longitude };
        setDraft(here);
        setCenter(here);
        setSelected(null);
      },
      () => alert("Konum alınamadı. Haritaya tıklayarak da nokta seçebilirsin."),
    );
  }

  const pin = selected?.kind === "pin" ? data.pins[selected.id] : undefined;
  const bounty = selected?.kind === "bounty" ? data.bounties[selected.id] : undefined;

  return (
    <main className="flex h-full flex-col bg-[#0b0a14] text-[#ece9ff] md:flex-row">
      <section className="relative h-[55vh] flex-1 md:h-full">
        <VibeMap
          pins={data.pins}
          bounties={data.bounties}
          venues={data.venues}
          draft={draft}
          center={center}
          onPick={(p) => {
            setDraft(p);
            setSelected(null);
          }}
          onSelect={setSelected}
        />
        <button className="btn-primary absolute bottom-4 left-4 z-[1000]" onClick={useMyLocation}>
          📍 Konumum
        </button>
      </section>

      <aside className="w-full space-y-3 overflow-y-auto p-4 md:w-[400px]">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">Proof-of-Vibe</h1>
            <p className="text-xs text-zinc-400">Şehrin canlı katmanı · {activeChain.name}</p>
          </div>
          <ConnectButton />
        </header>

        {POV_ADDRESS === "0x" && (
          <p className="card text-sm text-amber-300">NEXT_PUBLIC_POV_ADDRESS ayarlı değil: .env.local dosyasına kontrat adresini yaz.</p>
        )}
        {data.error && <p className="card text-xs text-red-300">Okuma hatası: {data.error.message.split("\n")[0]}</p>}

        {selected && (
          <button className="text-xs text-zinc-400 hover:text-white" onClick={() => setSelected(null)}>
            ← Yeni pin / bounty
          </button>
        )}
        {pin && selected && <PinPanel id={selected.id} pin={pin} />}
        {bounty && selected && <BountyPanel id={selected.id} bounty={bounty} challengeWindow={data.challengeWindow} />}
        {!selected && <CreatePanel draft={draft} venues={data.venues} />}

        <Leaderboard pins={data.pins} />
        <p className="text-center text-[10px] text-zinc-500">
          {data.pins.length} pin · {data.bounties.length} bounty · {Math.max(0, data.venues.length - 1)} mekân
        </p>
      </aside>
    </main>
  );
}
