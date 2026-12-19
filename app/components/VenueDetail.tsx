"use client";

import { ArrowLeft, Camera, Check, Copy, Plus, Wifi, X } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { CATEGORIES } from "@/lib/categories";
import { type Proof, type SceneKind, type ShotKey, type Target, type Task, TRAIT_LABEL, type TraitKey, type Venue, targetKey } from "@/lib/venues";
import { FloorPlan } from "./FloorPlan";
import { VenuePhoto } from "./PhotoScene";
import { TaskCard } from "./TaskCard";
import { Button, CategoryIcon, Empty, ProofNote } from "./ui";

type Picture = { title: string; photo?: string; scene?: SceneKind; proof: Proof };

const SHOTS: Record<Exclude<ShotKey, "entrance">, { title: string; scene: SceneKind }> = {
  menu: { title: "Menü", scene: "menu" },
  workspace: { title: "Çalışma alanı", scene: "tables" },
};

/** Haritadaki simgeye basınca açılan mekan paneli. */
export function VenueDetail({ venue, tasks, onBack, onProve }: { venue: Venue; tasks: Task[]; onBack: () => void; onProve: (t: Task) => void }) {
  const [tab, setTab] = useState<"info" | "send">("info");
  const [selected, setSelected] = useState<number | null>(null);
  const [picture, setPicture] = useState<Picture | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  const mine = tasks.filter((t) => t.venueId === venue.id);
  const taskFor = (target: Target) => mine.find((t) => targetKey(t.venueId, t.target) === targetKey(venue.id, target));
  const total = mine.reduce((sum, t) => sum + Number(t.reward), 0);
  const entrance = venue.shots.entrance;
  const entranceTask = taskFor({ type: "shot", key: "entrance" });
  const newOutletTask = venue.plan ? undefined : taskFor({ type: "outlet", n: venue.outlets.length + 1 });
  const proven = venue.outlets.filter((o) => o.proof).length;

  function open(p: Picture) {
    setPicture(p);
    dialog.current?.showModal();
  }
  function openOutlet(n: number) {
    const o = venue.outlets.find((x) => x.n === n);
    if (!o) return;
    setSelected(n);
    open({ title: `${n} numaralı priz: ${o.spot}`, photo: o.photo, scene: o.scene, proof: o.proof });
  }

  return (
    <div className="pb-6">
      <header>
        <div className="relative h-48">
          {entrance ? (
            <button type="button" className="block h-full w-full" aria-label="Giriş fotoğrafını büyüt" onClick={() => open({ title: "Giriş ve tabela", photo: entrance.photo, scene: "facade", proof: entrance.proof })}>
              <VenuePhoto photo={entrance.photo} scene="facade" name={venue.name} alt={`${venue.name} girişi`} className="block h-full w-full" />
            </button>
          ) : (
            <button
              type="button"
              disabled={!entranceTask}
              onClick={() => entranceTask && onProve(entranceTask)}
              className="grid h-full w-full place-content-center justify-items-center gap-1 bg-tq-wash text-tq-deep transition-colors duration-150 enabled:hover:bg-[#c8eeec]"
            >
              <Camera size={22} strokeWidth={1.5} aria-hidden />
              <span className="text-sm font-medium">{entranceTask ? "Giriş fotoğrafını ekle" : "Giriş fotoğrafı incelemede"}</span>
              {entranceTask && <span className="text-[13px] text-soft">{entranceTask.reward} MON</span>}
            </button>
          )}
          <button type="button" onClick={onBack} aria-label="Mekanlara dön" className="absolute left-3 top-3 grid size-10 place-items-center rounded-lg bg-white text-ink shadow-sm transition-colors duration-150 hover:bg-raised">
            <ArrowLeft size={18} strokeWidth={1.75} aria-hidden />
          </button>
        </div>
        <div className="flex gap-3 px-5 pt-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-tq text-white">
            <CategoryIcon category={venue.category} size={24} />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-medium leading-7">{venue.name}</h1>
            <p className="mt-0.5 text-[13px] leading-5 text-soft">
              {[CATEGORIES[venue.category].label, venue.street, venue.hours, venue.sample && "Örnek"].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>
      </header>

      <div role="tablist" aria-label="Mekan paneli" className="sticky top-0 z-10 mt-4 grid grid-cols-2 border-b border-line bg-page px-5">
        {([["info", "Bilgiler"], ["send", "Fotoğraf gönder"]] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={tab === id}
            aria-controls="venue-panel"
            onClick={() => setTab(id)}
            className={`-mb-px h-11 border-b-2 text-sm transition-colors duration-150 ${tab === id ? "border-tq font-medium text-tq-deep" : "border-transparent text-soft hover:text-ink"}`}
          >
            {label}
            {id === "send" && mine.length > 0 && <span className="ml-2 tabular-nums">{mine.length}</span>}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="venue-panel" aria-labelledby={`tab-${tab}`} className="px-5 pt-5">
        {tab === "send" ? (
          <div className="space-y-3">
            {mine.length > 0 ? (
              <>
                <p className="text-sm text-soft">
                  Eksikleri tamamla, toplam <span className="font-medium tabular-nums text-tq-deep">{total.toFixed(2)} MON</span>
                </p>
                {mine.map((t) => <TaskCard key={targetKey(t.venueId, t.target)} task={t} onProve={onProve} />)}
              </>
            ) : (
              <Empty>Bu mekanda eksik bilgi kalmadı</Empty>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {venue.wifi ? <WifiCard wifi={venue.wifi} /> : <Missing title="Wi-Fi şifresi" task={taskFor({ type: "wifi" })} onProve={onProve} />}

            <section aria-labelledby="outlets">
              <div className="mb-2 flex items-baseline justify-between">
                <h2 id="outlets" className="text-[15px] font-medium">Prizlerin yeri</h2>
                {venue.outlets.length > 0 && (
                  <span className="text-xs text-soft">{proven} kanıtlı{proven < venue.outlets.length && `, ${venue.outlets.length - proven} bekliyor`}</span>
                )}
              </div>
              {venue.plan && venue.outlets.length > 0 && (
                <div className="mb-3 rounded-2xl border border-line bg-surface p-3">
                  <FloorPlan plan={venue.plan} outlets={venue.outlets} selected={selected ?? 0} onSelect={openOutlet} />
                </div>
              )}
              <ul className="grid grid-cols-2 gap-3">
                {venue.outlets.map((o) => {
                  const task = taskFor({ type: "outlet", n: o.n });
                  return (
                    <Cell
                      key={o.n}
                      caption={o.spot}
                      proof={o.proof}
                      badge={<span className={`plate sm ${o.proof ? "" : "unproven"}`}>{o.n}</span>}
                      sketch={!o.photo}
                      label={`${o.n} numaralı prizi büyüt`}
                      onOpen={() => openOutlet(o.n)}
                      action={task && <AddPhoto task={task} onProve={onProve} />}
                    >
                      <VenuePhoto photo={o.photo} scene={o.scene} alt={`${o.n} numaralı priz: ${o.spot}`} className="block h-full w-full" />
                    </Cell>
                  );
                })}
                {newOutletTask && <EmptyCell title={newOutletTask.title} task={newOutletTask} onProve={onProve} />}
              </ul>
            </section>

            <section aria-labelledby="inside">
              <h2 id="inside" className="mb-2 text-[15px] font-medium">Menü ve masalar</h2>
              <ul className="grid grid-cols-2 gap-3">
                {(Object.keys(SHOTS) as (keyof typeof SHOTS)[]).map((key) => {
                  const shot = venue.shots[key];
                  const { title, scene } = SHOTS[key];
                  if (!shot) return <EmptyCell key={key} title={title} task={taskFor({ type: "shot", key })} onProve={onProve} />;
                  return (
                    <Cell key={key} caption={title} proof={shot.proof} sketch={!shot.photo} label={`${title} fotoğrafını büyüt`} onOpen={() => open({ title, photo: shot.photo, scene, proof: shot.proof })}>
                      <VenuePhoto photo={shot.photo} scene={scene} alt={`${venue.name}, ${title}`} className="block h-full w-full" />
                    </Cell>
                  );
                })}
              </ul>
            </section>

            <section aria-labelledby="traits">
              <h2 id="traits" className="mb-2 text-[15px] font-medium">Oturmadan önce</h2>
              <dl className="divide-y divide-line rounded-2xl border border-line bg-surface">
                {(Object.keys(TRAIT_LABEL) as TraitKey[]).map((key) => {
                  const trait = venue.traits[key];
                  const task = taskFor({ type: "trait", key });
                  return (
                    <div key={key} className="flex items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <dt className="text-[13px] leading-5 text-soft">{TRAIT_LABEL[key]}</dt>
                        <dd className="text-sm leading-5">{trait?.value ?? (task ? "Bilinmiyor" : "İncelemede")}</dd>
                        {trait && <ProofNote proof={trait.proof} />}
                      </div>
                      {task && <AddPhoto task={task} onProve={onProve} />}
                    </div>
                  );
                })}
              </dl>
            </section>
          </div>
        )}
      </div>

      <dialog
        ref={dialog}
        aria-label={picture?.title}
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="m-auto w-[min(880px,calc(100vw-32px))] overflow-hidden rounded-2xl bg-surface p-0 backdrop:bg-[#062a2c]/70"
      >
        {picture && (
          <>
            <VenuePhoto photo={picture.photo} scene={picture.scene} name={venue.name} alt={picture.title} className="block aspect-[16/10] max-h-[75vh] w-full" />
            <div className="flex items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium leading-5">{picture.title}</p>
                <p className="flex flex-wrap gap-x-3 text-xs leading-5 text-soft">
                  <ProofNote proof={picture.proof} />
                  {!picture.photo && "Temsili çizim"}
                </p>
              </div>
              <form method="dialog">
                <button className="grid size-10 place-items-center rounded-lg text-soft hover:bg-raised" aria-label="Kapat">
                  <X size={18} strokeWidth={1.75} aria-hidden />
                </button>
              </form>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}

function WifiCard({ wifi }: { wifi: NonNullable<Venue["wifi"]> }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(wifi.pass);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 1800);
  }
  return (
    <section aria-label="Wi-Fi" className="rounded-2xl bg-tq-deep p-4 text-white">
      <div className="flex items-center justify-between gap-3 text-[13px] text-white/85">
        <span className="flex min-w-0 items-center gap-2">
          <Wifi size={16} strokeWidth={1.75} className="shrink-0" aria-hidden />
          <span className="truncate">{wifi.ssid}</span>
        </span>
        {wifi.mbps && <span className="shrink-0 tabular-nums">{wifi.mbps} Mb/sn</span>}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="min-w-0 break-all font-plate text-[28px] leading-8">{wifi.pass}</span>
        <button
          type="button"
          onClick={copy}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-white px-3 text-sm font-medium text-tq-deep transition-colors duration-150 hover:bg-tq-wash focus-visible:outline-white"
        >
          {state === "copied" ? <Check size={16} aria-hidden /> : <Copy size={16} strokeWidth={1.75} aria-hidden />}
          <span aria-live="polite">{state === "copied" ? "Kopyalandı" : state === "failed" ? "Kopyalanamadı" : "Kopyala"}</span>
        </button>
      </div>
      <p className="mt-2 text-xs text-white/85">{wifi.proof === "ai" ? "Yapay zeka doğruladı" : wifi.proof === "peers" ? "2 kişi doğruladı" : "Kanıt bekliyor"}</p>
    </section>
  );
}

function Missing({ title, task, onProve }: { title: string; task?: Task; onProve: (t: Task) => void }) {
  return (
    <section className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-tq bg-tq-wash p-4">
      <div>
        <h2 className="text-[15px] font-medium leading-6">{title}</h2>
        <p className="text-[13px] leading-5 text-soft">{task ? "Henüz kimse eklemedi" : "Gönderilen fotoğraf incelemede"}</p>
      </div>
      {task && (
        <Button onClick={() => onProve(task)}>
          <Camera size={16} strokeWidth={1.75} aria-hidden />
          {task.reward} MON
        </Button>
      )}
    </section>
  );
}

function AddPhoto({ task, onProve }: { task: Task; onProve: (t: Task) => void }) {
  return (
    <Button kind="quiet" className="h-9 shrink-0 px-3 text-tq-deep" onClick={() => onProve(task)} aria-label={`${task.title}, ${task.reward} MON`}>
      <Camera size={16} strokeWidth={1.75} aria-hidden />
      {task.reward} MON
    </Button>
  );
}

function Cell({ caption, proof, badge, sketch, label, onOpen, action, children }: {
  caption: string; proof: Proof; badge?: ReactNode; sketch: boolean; label: string; onOpen: () => void; action?: ReactNode; children: ReactNode;
}) {
  return (
    <li className="flex flex-col">
      <button type="button" onClick={onOpen} aria-label={label} className="relative block aspect-[16/11] w-full overflow-hidden rounded-xl border border-line">
        {children}
        {badge && <span className="absolute left-2 top-2">{badge}</span>}
        {sketch && <span className="absolute bottom-2 right-2 rounded bg-white px-1.5 text-[11px] leading-5 text-soft">Temsili</span>}
      </button>
      <p className="mt-2 text-[13px] leading-[18px]">{caption}</p>
      <ProofNote proof={proof} />
      {action && <div className="mt-2">{action}</div>}
    </li>
  );
}

function EmptyCell({ title, task, onProve }: { title: string; task?: Task; onProve: (t: Task) => void }) {
  return (
    <li>
      <button
        type="button"
        disabled={!task}
        onClick={() => task && onProve(task)}
        className="grid aspect-[16/11] w-full place-content-center justify-items-center gap-1 rounded-xl border border-dashed border-tq bg-tq-wash px-2 text-center text-tq-deep transition-colors duration-150 enabled:hover:bg-[#c8eeec]"
      >
        <Plus size={20} strokeWidth={1.75} aria-hidden />
        <span className="text-[13px] font-medium leading-[18px]">{title}</span>
        <span className="text-xs text-soft">{task ? `${task.reward} MON` : "İncelemede"}</span>
      </button>
    </li>
  );
}
