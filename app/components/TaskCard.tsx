"use client";

import { Camera } from "lucide-react";
import type { Task } from "@/lib/venues";
import { Button } from "./ui";

export function TaskCard({ task, venueName, onProve }: { task: Task; venueName?: string; onProve: (t: Task) => void }) {
  return (
    <article className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[15px] font-medium leading-6">{task.title}</h3>
        <span className="shrink-0 text-[15px] font-medium tabular-nums text-tq-deep">{task.reward} MON</span>
      </div>
      {venueName && <p className="text-[13px] leading-5">{venueName}</p>}
      <p className="text-[13px] leading-5 text-soft">{task.brief}</p>
      <div className="mt-3 flex items-center justify-between gap-3">
        <Button className="h-9 px-3" onClick={() => onProve(task)}>
          <Camera size={16} strokeWidth={1.75} aria-hidden />
          Fotoğraf yükle
        </Button>
        <span className="text-[13px] tabular-nums text-soft">{task.points} mekan puanı</span>
      </div>
    </article>
  );
}
