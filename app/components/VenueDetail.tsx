"use client";

import { ArrowLeft, Camera, Check, Copy, Maximize2, Wifi, X } from "lucide-react";
import { useRef, useState } from "react";
import { type Task, TRAIT_LABEL, type TraitKey, type Venue, targetKey } from "@/lib/venues";
import { FloorPlan } from "./FloorPlan";
import { OutletPhoto } from "./OutletScene";
import { Button, ProofNote } from "./ui";

function WifiCard({ venue }: { venue: Venue }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const w = venue.wifi;
  if (!w) return null;
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 1800);
  }
  return (
    <section aria-label="Wi-Fi" className="rounded-2xl bg-tq-deep p-4 text-white">
      <div className="flex items-center justify-between text-[13px] text-white/85">
        <span className="flex min-w-0 items-center gap-2">
          <Wifi size={16} strokeWidth={1.75} aria-hidden />
          <span className="truncate">{w.ssid}</span>
        </span>
        {w.mbps && <span className="shrink-0 tabular-nums">{w.mbps} Mb/sn</span>}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="min-w-0 break-all font-plate text-[28px] leading-8">{w.pass}</span>
        <button
          type="button"
          onClick={() => copy(w.pass)}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-white px-3 text-sm font-medium text-tq-deep transition-colors duration-150 hover:bg-tq-wash focus-visible:outline-white"
        >
          {state === "copied" ? <Check size={16} aria-hidden /> : <Copy size={16} strokeWidth={1.75} aria-hidden />}
          <span aria-live="polite">{state === "copied" ? "Kopyalandı" : state === "failed" ? "Kopyalanamadı" : "Kopyala"}</span>
        </button>
      </div>
      <p className="mt-2 text-xs text-white/85">
        {w.proof === "ai" ? "Yapay zeka doğruladı" : w.proof === "peers" ? "2 kişi doğruladı" : "Kanıt bekliyor"}
      </p>
    </section>
  );
}

export function VenueDetail({ venue, tasks, onBack, onProve }: { venue: Venue; tasks: Task[]; onBack: () => void; onProve: (t: Task) => void }) {
  const [selected, setSelected] = useState(venue.outlets[0]?.n ?? 0);
  const dialog = useRef<HTMLDialogElement>(null);
  const outlet = venue.outlets.find((o) => o.n === selected);
  const alt = `${venue.name}, ${selected} numaralı priz: ${outlet?.spot}`;
  const taskFor = (key: string) => tasks.find((t) => targetKey(t.venueId, t.target) === key);
  const outletTask = outlet && taskFor(targetKey(venue.id, { type: "outlet", n: outlet.n }));

  const newOutletTask = venue.plan ? undefined : taskFor(targetKey(venue.id, { type: "outlet", n: venue.outlets.length + 1 }));

  return (
    <div className="pb-6">
      <header className="px-5 pb-4 pt-3">
        <button type="button" onClick={onBack} className="-ml-2 inline-flex h-8 items-center gap-2 rounded-lg px-2 text-[13px] text-soft transition-colors duration-150 hover:bg-raised hover:text-ink">
          <ArrowLeft size={16} strokeWidth={1.75} aria-hidden />
          Mekanlar
        </button>
        <h1 className="mt-2 text-2xl font-medium leading-8">{venue.name}</h1>
        <p className="text-sm leading-5 text-soft">{[venue.sample && "Örnek", venue.kind, venue.street, venue.hours].filter(Boolean).join(" · ")}</p>
      </header>

      <div className="space-y-6 px-5">
        <WifiCard venue={venue} />

        {outlet && (
          <section aria-labelledby="outlets">
            <div className="mb-2 flex items-baseline justify-between">
              <h2 id="outlets" className="text-[15px] font-medium">Prizler</h2>
              <span className="text-xs text-soft">
                {venue.outlets.filter((o) => o.proof).length} kanıtlı, {venue.outlets.filter((o) => !o.proof).length} bekliyor
              </span>
            </div>
            <div className="overflow-hidden rounded-2xl border border-line bg-surface">
              {venue.plan ? (
                <div className="p-3">
                  <FloorPlan plan={venue.plan} outlets={venue.outlets} selected={selected} onSelect={setSelected} />
                </div>
              ) : (
                <div className="flex flex-wrap gap-2 p-3">
                  {venue.outlets.map((o) => (
                    <button key={o.n} type="button" aria-label={`${o.n} numaralı priz: ${o.spot}`} aria-pressed={o.n === selected} onClick={() => setSelected(o.n)} className={`plate sm ${o.n === selected ? "ring-[3px] ring-tq-bright" : ""}`}>
                      {o.n}
                    </button>
                  ))}
                </div>
              )}
              <button type="button" onClick={() => dialog.current?.showModal()} className="group relative block w-full" aria-label="Fotoğrafı büyüt">
                <OutletPhoto photo={outlet.photo} scene={outlet.scene} alt={alt} className="block h-44 w-full" />
                <span className="absolute right-3 top-3 grid size-8 place-items-center rounded-lg bg-white text-ink transition-colors duration-150 group-hover:bg-tq-wash">
                  <Maximize2 size={16} strokeWidth={1.75} aria-hidden />
                </span>
                {!outlet.photo && <span className="absolute bottom-3 left-3 rounded bg-white px-2 py-1 text-xs text-soft">Temsili çizim</span>}
              </button>
              <div className="flex items-start gap-3 p-3">
                <span className={`plate sm shrink-0 ${outlet.proof ? "" : "unproven"}`}>{outlet.n}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-5">{outlet.spot}</p>
                  <ProofNote proof={outlet.proof} />
                </div>
              </div>
              {outletTask && (
                <div className="px-3 pb-3">
                  <Button className="w-full" onClick={() => onProve(outletTask)}>
                    <Camera size={16} strokeWidth={1.75} aria-hidden />
                    Fotoğrafla, {outletTask.reward} MON
                  </Button>
                </div>
              )}
            </div>
          </section>
        )}

        {newOutletTask && (
          <section className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="text-[15px] font-medium leading-6">{outlet ? "Başka priz var mı?" : "Priz var mı, henüz bilinmiyor"}</h2>
            <p className="text-[13px] leading-5 text-soft">Prizi ve yanındaki masayı çek, yerini yaz</p>
            <Button className="mt-3 w-full" onClick={() => onProve(newOutletTask)}>
              <Camera size={16} strokeWidth={1.75} aria-hidden />
              {newOutletTask.title}, {newOutletTask.reward} MON
            </Button>
          </section>
        )}

        <section aria-labelledby="traits">
          <h2 id="traits" className="mb-2 text-[15px] font-medium">Oturmadan önce</h2>
          <dl className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {!venue.wifi && <Row label="Wi-Fi şifresi" task={taskFor(targetKey(venue.id, { type: "wifi" }))} onProve={onProve} />}
            {(Object.keys(TRAIT_LABEL) as TraitKey[]).map((key) => (
              <Row key={key} label={TRAIT_LABEL[key]} trait={venue.traits[key]} task={taskFor(targetKey(venue.id, { type: "trait", key }))} onProve={onProve} />
            ))}
          </dl>
        </section>
      </div>

      {outlet && (
        <dialog
          ref={dialog}
          aria-label={alt}
          onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
          className="m-auto w-[min(880px,calc(100vw-32px))] overflow-hidden rounded-2xl bg-surface p-0 backdrop:bg-[#062a2c]/70"
        >
          <OutletPhoto photo={outlet.photo} scene={outlet.scene} alt={alt} className="block aspect-[16/10] max-h-[75vh] w-full" />
          <div className="flex items-center gap-3 p-4">
            <span className={`plate sm shrink-0 ${outlet.proof ? "" : "unproven"}`}>{outlet.n}</span>
            <p className="min-w-0 flex-1 text-sm">{outlet.spot}</p>
            <form method="dialog">
              <button className="grid size-10 place-items-center rounded-lg text-soft hover:bg-raised" aria-label="Kapat">
                <X size={18} strokeWidth={1.75} aria-hidden />
              </button>
            </form>
          </div>
        </dialog>
      )}
    </div>
  );
}

function Row({ label, trait, task, onProve }: { label: string; trait?: Venue["traits"][TraitKey]; task?: Task; onProve: (t: Task) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <dt className="text-[13px] leading-5 text-soft">{label}</dt>
        <dd className="text-sm leading-5">{trait?.value ?? (task ? "Bilinmiyor" : "İncelemede")}</dd>
        {trait && <ProofNote proof={trait.proof} />}
      </div>
      {task && (
        <Button kind="quiet" className="h-9 shrink-0 px-3 text-tq-deep" onClick={() => onProve(task)} aria-label={`${task.title}, ${task.reward} MON`}>
          <Camera size={16} strokeWidth={1.75} aria-hidden />
          {task.reward} MON
        </Button>
      )}
    </div>
  );
}
