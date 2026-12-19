"use client";

import { Laptop, Plug, Search, Wifi } from "lucide-react";
import { useState } from "react";
import { CATEGORIES } from "@/lib/categories";
import type { Task, Venue } from "@/lib/venues";
import { useGame } from "@/lib/store";
import { VenuePhoto } from "./PhotoScene";
import { Empty, PanelHeader, inputClass } from "./ui";

const FILTERS = [
  { id: "wifi", label: "Wi-Fi", Icon: Wifi, test: (v: Venue) => !!v.wifi?.proof },
  { id: "plug", label: "3+ priz", Icon: Plug, test: (v: Venue) => v.outlets.filter((o) => o.proof).length >= 3 },
  { id: "laptop", label: "Laptop serbest", Icon: Laptop, test: (v: Venue) => !!v.traits.laptop?.proof && /serbest|sınırı yok/i.test(v.traits.laptop.value) },
];

export function VenueList({ venues, tasks, onOpen }: { venues: Venue[]; tasks: Task[]; onOpen: (id: string) => void }) {
  const covers = useGame().data?.covers ?? {};
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<string[]>([]);
  const q = query.trim().toLocaleLowerCase("tr");
  const shown = venues.filter(
    (v) =>
      `${v.name} ${v.street} ${CATEGORIES[v.category].label}`.toLocaleLowerCase("tr").includes(q) &&
      FILTERS.every((f) => !active.includes(f.id) || f.test(v)),
  );

  return (
    <>
      <PanelHeader title="Mekanlar">Wi-Fi, priz, menü ve masalar, fotoğrafla kanıtlanmış</PanelHeader>
      <div className="space-y-3 px-5 @min-[360px]:px-8">
        <div className="relative">
          <Search size={16} strokeWidth={1.75} className="absolute left-3 top-3 text-faint" aria-hidden />
          <input aria-label="Mekan ara" className={`${inputClass} pl-9`} placeholder="Mekan, tür veya sokak" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2">
          {FILTERS.map(({ id, label, Icon }) => {
            const on = active.includes(id);
            return (
              <button
                key={id}
                type="button"
                aria-pressed={on}
                onClick={() => setActive(on ? active.filter((x) => x !== id) : [...active, id])}
                className={`inline-flex h-8 items-center gap-2 rounded-lg border px-3 text-[13px] transition-colors duration-150 ${
                  on ? "border-tq bg-tq-wash text-tq-deep" : "border-line bg-surface text-soft hover:bg-raised"
                }`}
              >
                <Icon size={16} strokeWidth={1.75} aria-hidden />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <ul className="mt-5 space-y-3 px-5 pb-8 @min-[360px]:px-8">
        {shown.map((v) => {
          const proven = v.outlets.filter((o) => o.proof).length;
          const open = tasks.filter((t) => t.venueId === v.id);
          const total = open.reduce((sum, t) => sum + Number(t.reward), 0);
          return (
            <li key={v.id}>
              <button type="button" onClick={() => onOpen(v.id)} className="flex w-full gap-4 rounded-2xl border border-line bg-surface p-3 text-left transition-colors duration-150 hover:bg-raised">
                <VenuePhoto photo={covers[v.id]} scene="facade" name={v.name} alt="" className="block h-24 w-20 shrink-0 rounded-xl @min-[360px]:w-28 @min-[440px]:w-36" />
                <span className="flex min-w-0 flex-1 flex-col py-1">
                  <span className="block truncate text-[17px] font-medium leading-6">{v.name}</span>
                  <span className="block truncate text-sm leading-5 text-soft">{CATEGORIES[v.category].label}{v.street && ` · ${v.street}`}</span>
                  <span className="mt-auto flex flex-wrap items-center gap-x-4 text-[13px] leading-5 text-soft">
                    <span className={`inline-flex items-center gap-1 ${v.wifi?.proof ? "text-tq-deep" : ""}`}><Wifi size={16} strokeWidth={1.75} aria-hidden />{v.wifi?.proof ? "Var" : "Bilinmiyor"}</span>
                    <span className={`inline-flex items-center gap-1 tabular-nums ${proven ? "text-tq-deep" : ""}`}><Plug size={16} strokeWidth={1.75} aria-hidden />{proven || "Bilinmiyor"}</span>
                    {open.length > 0 && <span className="ml-auto font-medium tabular-nums text-tq-deep">{total.toFixed(2)} MON</span>}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {shown.length === 0 && (
        <div className="p-5">
          <Empty>Bu ölçülere uyan mekan yok</Empty>
        </div>
      )}
    </>
  );
}
