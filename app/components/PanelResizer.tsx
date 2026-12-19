"use client";

import { useRef } from "react";

const MIN = 280;
/** Bundan dara çekilince panel kapanır */
const CLOSE = 180;
/** Haritaya en az bu kadar yer kalır */
const MAP_MIN = 320;

/** Panelin sağ kenarı: sürükleyerek ya da ok tuşlarıyla genişliği değiştirir. */
export function PanelResizer({ width, onWidth, onClose }: { /** Henüz değiştirilmediyse null */ width: number | null; onWidth: (w: number) => void; onClose: () => void }) {
  const grab = useRef<number | null>(null);
  const panel = (el: HTMLElement) => el.parentElement!.getBoundingClientRect();
  const set = (el: HTMLElement, w: number) => onWidth(Math.round(Math.max(MIN, Math.min(w, window.innerWidth - panel(el).left - MAP_MIN))));

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Panel genişliği"
      aria-valuemin={MIN}
      aria-valuenow={width ?? undefined}
      tabIndex={0}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        grab.current = e.clientX - panel(e.currentTarget).right;
      }}
      onPointerMove={(e) => {
        if (grab.current === null) return;
        const w = e.clientX - grab.current - panel(e.currentTarget).left;
        if (w < CLOSE) {
          grab.current = null;
          onClose();
        } else set(e.currentTarget, w);
      }}
      onLostPointerCapture={() => {
        grab.current = null;
      }}
      onKeyDown={(e) => {
        const step = e.key === "ArrowLeft" ? -24 : e.key === "ArrowRight" ? 24 : 0;
        if (!step) return;
        e.preventDefault();
        set(e.currentTarget, panel(e.currentTarget).width + step);
      }}
      className="group absolute inset-y-0 -right-3 z-20 grid w-4 cursor-col-resize touch-none place-items-center max-md:hidden"
    >
      <span className="h-14 w-1.5 rounded-full border border-surface bg-faint transition-colors duration-150 group-hover:bg-tq group-active:bg-tq" />
    </div>
  );
}
