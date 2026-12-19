"use client";

import { Armchair, ChevronRight, Plug, Utensils, Wifi } from "lucide-react";
import { useState } from "react";
import { CATEGORIES } from "@/lib/categories";
import type { MyLocation } from "@/lib/location";
import { useGame } from "@/lib/store";
import { type Target, type Task, type Venue, targetKey } from "@/lib/venues";
import { distance } from "@/lib/verify";
import { VenuePhoto } from "./PhotoScene";
import { Empty, PanelHeader } from "./ui";

const KINDS = {
  food: { label: "Yeme içme", Icon: Utensils },
  charge: { label: "Şarj", Icon: Plug },
  wifi: { label: "Wi-Fi", Icon: Wifi },
  place: { label: "Ortam", Icon: Armchair },
};
type Kind = keyof typeof KINDS;

function kindOf(t: Target): Kind {
  if (t.type === "outlet") return "charge";
  if (t.type === "wifi") return "wifi";
  return t.type === "shot" && (t.key === "menu" || t.key === "order") ? "food" : "place";
}

/** Kartlar aynı boyda kalsın; gerisi mekanın kendi ekranında. */
const SHOWN = 3;

/** Her türden birer görev öne gelir: kart üç kez priz sormaz. */
function mixed(tasks: Task[]): Task[] {
  const seen = new Set<Kind>();
  const first = tasks.filter((t) => {
    const kind = kindOf(t.target);
    return !seen.has(kind) && seen.add(kind);
  });
  return [...first, ...tasks.filter((t) => !first.includes(t))];
}

const away = (m: number) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} km`);

/** Görevler mekanlara göre: nereye gidersen orada ne yapabileceğini gösterir. */
export function TaskBoard({ tasks, venues, me, onProve, onOpen }: {
  tasks: Task[];
  venues: Venue[];
  /** Biliniyorsa yakındaki mekanlar önce gelir */
  me: MyLocation | null;
  onProve: (t: Task) => void;
  onOpen: (venueId: string) => void;
}) {
  const covers = useGame().data?.covers ?? {};
  const [kind, setKind] = useState<Kind | null>(null);
  const places = venues
    .map((v) => ({ v, tasks: mixed(tasks.filter((t) => t.venueId === v.id && (!kind || kindOf(t.target) === kind))), m: me ? distance(me, v) : null }))
    .filter((p) => p.tasks.length > 0)
    .sort((a, b) => (a.m ?? 0) - (b.m ?? 0));

  return (
    <>
      <PanelHeader title="Görevler">Bir mekana uğra, zaten yapacağın şeyi fotoğrafla. Onaylanınca MON’un gelir</PanelHeader>
      <div role="group" aria-label="Görev türü" className="flex flex-wrap gap-2 px-5 pb-6 md:px-8">
        {([null, ...Object.keys(KINDS)] as (Kind | null)[]).map((k) => {
          const on = kind === k;
          const Icon = k && KINDS[k].Icon;
          return (
            <button
              key={k ?? "all"}
              type="button"
              aria-pressed={on}
              onClick={() => setKind(k)}
              className={`inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-sm transition-colors duration-150 ${on ? "border-tq bg-tq font-medium text-white" : "border-line bg-surface text-soft hover:bg-raised"}`}
            >
              {Icon && <Icon size={18} strokeWidth={1.75} aria-hidden />}
              {k ? KINDS[k].label : "Hepsi"}
            </button>
          );
        })}
      </div>

      {places.length === 0 ? (
        <div className="px-5 md:px-8"><Empty>Bu türde açık görev yok</Empty></div>
      ) : (
        <ul className="grid gap-6 px-5 pb-10 md:px-8 lg:grid-cols-2 xl:grid-cols-3">
          {places.map(({ v, tasks: open, m }) => {
            const total = open.reduce((sum, t) => sum + Number(t.reward), 0);
            return (
              <li key={v.id} className="flex flex-col overflow-hidden rounded-3xl border border-line bg-surface">
                <button type="button" onClick={() => onOpen(v.id)} aria-label={`${v.name} ekranını aç`} className="group block text-left -outline-offset-2">
                  <VenuePhoto photo={covers[v.id]} scene="facade" name={v.name} alt="" className="block h-48 w-full" />
                  <span className="flex items-baseline justify-between gap-4 px-5 pb-3 pt-4">
                    <span className="min-w-0">
                      <span className="block truncate text-xl font-medium leading-7 transition-colors duration-150 group-hover:text-tq-deep">{v.name}</span>
                      <span className="block truncate text-sm leading-5 text-soft">{[m !== null && away(m), CATEGORIES[v.category].label, v.street].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-xl font-medium leading-7 tabular-nums text-tq-deep">{total.toFixed(2)} MON</span>
                      <span className="block text-sm leading-5 tabular-nums text-soft">{open.length} görev</span>
                    </span>
                  </span>
                </button>
                <ul className="border-t border-line">
                  {open.slice(0, SHOWN).map((t) => {
                    const { Icon } = KINDS[kindOf(t.target)];
                    return (
                      <li key={targetKey(t.venueId, t.target)} className="border-b border-line last:border-b-0">
                        <button type="button" onClick={() => onProve(t)} className="flex w-full items-center gap-4 px-5 py-3 text-left -outline-offset-2 transition-colors duration-150 hover:bg-raised">
                          <Icon size={20} strokeWidth={1.75} className="shrink-0 text-tq" aria-hidden />
                          <span className="min-w-0 flex-1">
                            <span className="block text-[15px] font-medium leading-6">{t.title}</span>
                            <span className="line-clamp-2 text-sm leading-5 text-soft">{t.brief}</span>
                          </span>
                          <span className="shrink-0 text-[15px] font-medium tabular-nums">{t.reward}</span>
                          <ChevronRight size={18} strokeWidth={1.75} className="shrink-0 text-faint" aria-hidden />
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {open.length > SHOWN && (
                  <button type="button" onClick={() => onOpen(v.id)} className="mt-auto border-t border-line px-5 py-3 text-left text-sm font-medium text-tq-deep -outline-offset-2 transition-colors duration-150 hover:bg-raised">
                    {open.length - SHOWN} görev daha
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
