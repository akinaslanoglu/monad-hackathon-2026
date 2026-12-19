"use client";

import { Camera, Flag, LocateFixed, MapPin, PanelLeftOpen, Plus, UserCheck, Wallet } from "lucide-react";
import dynamic from "next/dynamic";
import { type CSSProperties, useState } from "react";
import { AccountsBoard } from "@/components/Accounts";
import { AddVenue, EMPTY_FORM, type VenueForm, toDraft } from "@/components/AddVenue";
import { TerritoryBoard, VerifyBoard } from "@/components/Boards";
import { Modal } from "@/components/Modal";
import { PanelResizer } from "@/components/PanelResizer";
import { ProofFlow } from "@/components/ProofFlow";
import { Button, CloseButton } from "@/components/ui";
import { TaskBoard } from "@/components/TaskBoard";
import { VenueDetail } from "@/components/VenueDetail";
import { VenueList } from "@/components/VenueList";
import { WalletButton } from "@/components/WalletButton";
import type { Focus, LatLng } from "@/components/CityMap";
import { useMyLocation } from "@/lib/location";
import { useVibeStore } from "@/lib/store";
import { type Task, type Venue, newVenue, targetKey, venueTask } from "@/lib/venues";

// Leaflet tarayıcıda `window` kullanır: sunucu render'ından çıkar.
const CityMap = dynamic(() => import("@/components/CityMap"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-soft">Harita yükleniyor</div>,
});

const MENU = [
  { id: "venues", label: "Mekanlar", Icon: MapPin },
  { id: "add", label: "Mekan ekle", Icon: Plus },
  { id: "tasks", label: "Görevler", Icon: Camera },
  { id: "verify", label: "Doğrula", Icon: UserCheck },
  { id: "territory", label: "Hakimiyet", Icon: Flag },
  { id: "accounts", label: "Hesaplar", Icon: Wallet },
] as const;

type Tab = (typeof MENU)[number]["id"];

export default function Home() {
  const { venues, submissions, scores, tasks, live, demo, canPlay, canVote, offline, submit, approve, paid, vote, voting, voteError } = useVibeStore();
  const [tab, setTab] = useState<Tab>("venues");
  const [venueId, setVenueId] = useState<string | null>(null);
  const [task, setTask] = useState<Task | null>(null);
  /** Haritanın yanındaki panel kapatıldı mı? */
  const [panelClosed, setPanelClosed] = useState(false);
  /** Sürüklenerek verilen genişlik; null ise ekrana göre */
  const [panelWidth, setPanelWidth] = useState<number | null>(null);

  const [focus, setFocus] = useState<Focus | null>(null);
  const [draft, setDraft] = useState<LatLng | null>(null);
  const [form, setForm] = useState<VenueForm>(EMPTY_FORM);
  /** Eklenmek üzere kanıtı çekilen, henüz listede olmayan mekan */
  const [adding, setAdding] = useState<Venue | null>(null);
  const { me, failed: locationError, locate: findMe } = useMyLocation();

  const venue = adding ?? venues.find((v) => v.id === venueId);
  const counts: Partial<Record<Tab, number>> = {
    tasks: tasks.length,
    verify: submissions.filter((s) => s.stage === "peers" && !s.mine && !s.voted).length,
  };

  function go(next: Tab) {
    setTab(next);
    setDraft(null);
    setForm(EMPTY_FORM);
    setAdding(null);
    setVenueId(null);
    setTask(null);
  }
  function openVenue(id: string) {
    flyToVenue(id);
    go("venues");
    setVenueId(id);
  }
  function closeVenue() {
    setVenueId(null);
    setTask(null);
  }
  function flyToVenue(id: string) {
    const v = venues.find((x) => x.id === id);
    if (v) setFocus({ lat: v.lat, lng: v.lng });
  }
  function locate(then?: (p: LatLng) => void) {
    findMe((here) => {
      // Bilgisayarda konum kabaca bulunur: hata payı büyükse çevreyi de göster.
      const zoom = here.accuracy > 1000 ? 13 : here.accuracy > 150 ? 15 : undefined;
      setFocus({ lat: here.lat, lng: here.lng, zoom });
      then?.({ lat: here.lat, lng: here.lng });
    });
  }
  function prove(t: Task) {
    if (t.venueId !== venueId && !wide) flyToVenue(t.venueId);
    setVenueId(t.venueId);
    setTask(t);
  }
  function startAdding() {
    const v = newVenue(toDraft(form, draft!));
    setAdding(v);
    setTask(venueTask(v));
  }
  const demoVote = (id: number) => vote({ id, yes: true, demo: true });
  const approveSent = approve && (async (id: number) => {
    await approve(id);
    if (adding) setDraft(null);
  });

  const proof = task && venue && (
    <ProofFlow
      task={task}
      venue={venue}
      submissions={submissions}
      live={live}
      demo={demo}
      canPlay={canPlay}
      onBack={() => {
        setTask(null);
        setAdding(null);
      }}
      onSubmit={async (p) => {
        const sent = await submit({ task, venue, ...p });
        if (adding) {
          setForm(EMPTY_FORM);
          // Onaylandıysa yerini mekanın kendi plakası alır; oylamadaysa iğne haritada kalır.
          if (sent.stage === "approved") setDraft(null);
        }
        return sent;
      }}
      onApprove={approveSent}
      onDemoVote={demoVote}
      onPaid={paid}
      onDone={openVenue}
    />
  );

  const wide = tab !== "venues" && tab !== "add";
  const hidden = panelClosed && !wide;

  return (
    <div className="flex h-dvh flex-col-reverse md:flex-row">
      <nav aria-label="Ana menü" className="flex shrink-0 border-line bg-surface max-md:border-t md:w-[76px] md:flex-col md:border-r md:p-3 lg:w-[240px] lg:p-4">
        <p className="mb-6 flex h-12 items-center gap-3 px-1 text-[22px] font-semibold text-tq-deep max-md:hidden">
          <svg viewBox="0 0 32 32" className="size-9 shrink-0 max-lg:mx-auto" aria-hidden>
            <rect width="32" height="32" rx="9" className="fill-tq" />
            <path d="M16 27S25 19.4 25 13.2a9 9 0 0 0-18 0C7 19.4 16 27 16 27Z" fill="#fff" />
            <circle cx="16" cy="13.2" r="4.6" fill="none" className="stroke-tq" strokeWidth="2.4" />
            <circle cx="16" cy="13.2" r="1.5" className="fill-tq" />
          </svg>
          <span className="max-lg:sr-only">GeoSnap</span>
        </p>
        <ul className="flex flex-1 md:flex-col md:gap-1">
          {MENU.map(({ id, label, Icon }) => {
            const on = tab === id;
            return (
              <li key={id} className="max-md:flex-1">
                <button
                  type="button"
                  aria-current={on ? "page" : undefined}
                  onClick={() => {
                    setPanelClosed(false);
                    go(id);
                  }}
                  className={`flex w-full items-center gap-3 rounded-lg transition-colors duration-150 max-lg:h-14 max-lg:flex-col max-lg:justify-center max-lg:gap-1 max-lg:text-[11px] lg:h-11 lg:px-3 lg:text-[15px] ${
                    on ? "bg-tq-wash font-medium text-tq-deep" : "text-soft hover:bg-raised hover:text-ink"
                  }`}
                >
                  <Icon size={20} strokeWidth={1.75} aria-hidden />
                  <span className="lg:flex-1 lg:text-left">{label}</span>
                  {!!counts[id] && <span className="text-[13px] tabular-nums max-lg:sr-only">{counts[id]! > 99 ? "99+" : counts[id]}</span>}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="max-md:hidden">
          <WalletButton />
        </div>
      </nav>

      <div className="relative flex min-h-0 flex-1 flex-col-reverse md:flex-row">
        {/* Harita gerekmeyen ekranlar bütün alanı kaplar; harita altta yerini ve boyutunu korur. */}
        <div
          style={{ "--panel": `${panelWidth}px` } as CSSProperties}
          className={`min-h-0 max-md:flex-1 md:shrink-0 ${panelWidth ? "md:w-[var(--panel)]" : "md:w-[372px] xl:w-[460px]"} ${hidden ? "hidden" : ""} ${wide ? "" : "relative z-10"}`}
        >
          {!wide && <PanelResizer width={panelWidth} onWidth={setPanelWidth} onClose={() => setPanelClosed(true)} />}
        <main key={tab} className={`overflow-y-auto bg-page ${wide ? "absolute inset-0 z-10" : "@container relative h-full border-line md:border-r"}`}>
          {!wide && <CloseButton label="Paneli kapat" onClick={() => setPanelClosed(true)} className="absolute right-5 top-6 z-10 md:right-6 md:top-8" />}
          {offline && <p role="alert" className="bg-surface px-5 py-2 text-[13px] text-bad">{offline}</p>}
          <div key={adding ? "adding" : tab} className={`rise ${wide ? "mx-auto max-w-[1240px]" : ""}`}>
            {adding && proof ? (
              proof
            ) : tab === "add" ? (
              <AddVenue form={form} draft={draft} onForm={setForm} onLocate={() => locate(setDraft)} onNext={startAdding} />
            ) : tab === "venues" ? (
              <VenueList venues={venues} tasks={tasks} onOpen={openVenue} />
            ) : tab === "tasks" ? (
              <TaskBoard tasks={tasks} venues={venues} me={me} onProve={prove} onOpen={setVenueId} />
            ) : tab === "verify" ? (
              <VerifyBoard submissions={submissions} venues={venues} canPlay={canVote} voting={voting} error={voteError} onVote={(id, yes) => vote({ id, yes })} onApprove={approve} onDemoVote={demo ? demoVote : undefined} onPaid={paid} />
            ) : tab === "accounts" ? (
              <AccountsBoard onOpen={openVenue} />
            ) : (
              <TerritoryBoard scores={scores} venues={venues} submissions={submissions} onOpen={openVenue} />
            )}
          </div>
        </main>
        </div>

        {/* isolate: Leaflet'in yüksek z-index'leri haritanın içinde kalır */}
        <section aria-label="Harita" inert={wide} className={`relative isolate min-h-0 md:flex-1 ${hidden ? "max-md:flex-1" : "max-md:h-[38vh]"}`}>
          <CityMap
            venues={venues}
            scores={scores}
            selectedId={venueId}
            focus={focus}
            me={me}
            draft={draft}
            onSelect={openVenue}
            onPick={tab === "add" && !adding ? setDraft : undefined}
          />
          <div className="absolute left-3 top-3 z-[1000] flex flex-wrap gap-2">
            {hidden && (
              <Button kind="quiet" className="px-3" onClick={() => setPanelClosed(false)}>
                <PanelLeftOpen size={16} strokeWidth={1.75} aria-hidden />
                {tab === "add" ? "Forma dön" : "Mekan listesi"}
              </Button>
            )}
            <Button kind="quiet" className="px-3" onClick={() => locate()}>
              <LocateFixed size={16} strokeWidth={1.75} aria-hidden />
              Konumum
            </Button>
            {locationError && <p role="alert" className="flex h-10 items-center rounded-lg bg-surface px-3 text-[13px] text-bad">Konum alınamadı</p>}
          </div>
          <div className="absolute right-3 top-3 z-[1000] md:hidden">
            <WalletButton />
          </div>
        </section>
      </div>

      {venue && !adding && (
        <Modal label={venue.name} page={task ? targetKey(task.venueId, task.target) : venue.id} onClose={closeVenue} onBack={task ? () => setTask(null) : undefined}>
          {proof || <VenueDetail venue={venue} tasks={tasks} onClose={closeVenue} onProve={prove} />}
        </Modal>
      )}
    </div>
  );
}
