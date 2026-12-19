"use client";

import { Laptop, Plug, Search, Wifi } from "lucide-react";
import { useState } from "react";
import { CATEGORIES } from "@/lib/categories";
import type { Task, Venue } from "@/lib/venues";
import { CategoryIcon, Empty, PanelHeader, inputClass } from "./ui";

const FILTERS = [
  { id: "wifi", label: "Wi-Fi", Icon: Wifi, test: (v: Venue) => !!v.wifi?.proof },
  { id: "plug", label: "3+ priz", Icon: Plug, test: (v: Venue) => v.outlets.filter((o) => o.proof).length >= 3 },
  { id: "laptop", label: "Laptop serbest", Icon: Laptop, test: (v: Venue) => /serbest|sınırı yok/i.test(v.traits.laptop?.value ?? "") },
];

export function VenueList({ venues, tasks, onOpen }: { venues: Venue[]; tasks: Task[]; onOpen: (id: string) => void }) {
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
      <div className="space-y-3 px-5">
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

      <ul className="mt-4 border-t border-line">
        {shown.map((v) => {
          const proven = v.outlets.filter((o) => o.proof).length;
          const open = tasks.filter((t) => t.venueId === v.id);
          const total = open.reduce((sum, t) => sum + Number(t.reward), 0);
          return (
            <li key={v.id} className="border-b border-line">
              <button type="button" onClick={() => onOpen(v.id)} className="flex w-full items-center gap-3 px-5 py-3 text-left transition-colors duration-150 hover:bg-raised">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-tq text-white">
                  <CategoryIcon category={v.category} size={22} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium leading-5">{v.name}</span>
                  <span className="block truncate text-[13px] leading-5 text-soft">
                    {CATEGORIES[v.category].label} · {proven ? `${proven} priz` : "Priz bilinmiyor"} · {v.wifi?.proof ? "Wi-Fi var" : "Wi-Fi bilinmiyor"}
                  </span>
                </span>
                {open.length > 0 && (
                  <span className="shrink-0 text-right text-xs leading-4 text-soft">
                    <span className="block text-[13px] font-medium tabular-nums text-tq-deep">{total.toFixed(2)} MON</span>
                    {open.length} görev
                  </span>
                )}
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
