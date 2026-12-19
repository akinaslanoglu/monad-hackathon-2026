"use client";

import type { ReactNode } from "react";
import type { Outlet, PlanKind } from "@/lib/venues";

const T = ({ x, y, w = 26, h = 26 }: { x: number; y: number; w?: number; h?: number }) => (
  <rect x={x} y={y} width={w} height={h} rx="4" fill="#fff" stroke="#8fb3b4" strokeWidth="1.2" />
);
const Label = ({ x, y, children }: { x: number; y: number; children: ReactNode }) => (
  <text x={x} y={y} fontSize="11" fill="#43595c" textAnchor="middle">{children}</text>
);
const Glass = ({ d }: { d: string }) => <path d={d} stroke="#14bdbd" strokeWidth="5" />;

// 320×200 kroki. Priz koordinatları (yüzde) bu çizimlere göre verildi.
const PLANS: Record<PlanKind, ReactNode> = {
  corner: (
    <>
      <path d="M232 190H16V14H304V190H276" fill="#f7fbfb" stroke="#24393b" strokeWidth="5" strokeLinejoin="round" />
      <Glass d="M48 14H112M150 14H214" />
      <rect x="20" y="64" width="20" height="92" rx="4" fill="#bfe5e4" />
      <T x={64} y={32} /><T x={122} y={32} /><T x={180} y={32} />
      <T x={52} y={72} /><T x={52} y={118} /><T x={120} y={96} /><T x={120} y={142} />
      <path d="M216 72H300V96H240V160H216Z" fill="#dfeaea" stroke="#8fb3b4" strokeWidth="1.2" />
      <Label x={264} y={88}>Bar</Label>
      <Label x={254} y={186}>Giriş</Label>
    </>
  ),
  hall: (
    <>
      <path d="M16 148V14H304V190H16V184" fill="#f7fbfb" stroke="#24393b" strokeWidth="5" strokeLinejoin="round" />
      <Glass d="M60 14H136M186 14H262" />
      <T x={72} y={62} w={72} h={64} /><T x={164} y={62} w={72} h={64} />
      <rect x="280" y="62" width="20" height="78" rx="4" fill="#bfe5e4" />
      <T x={44} y={26} w={22} h={18} /><T x={206} y={26} w={22} h={18} />
      <rect x="180" y="160" width="120" height="26" fill="#dfeaea" stroke="#8fb3b4" strokeWidth="1.2" />
      <Label x={206} y={177}>Bar</Label>
      <Label x={44} y={170}>Giriş</Label>
    </>
  ),
  long: (
    <>
      <path d="M16 96V44H304V166H16V156" fill="#f7fbfb" stroke="#24393b" strokeWidth="5" strokeLinejoin="round" />
      <Glass d="M16 106V146" />
      <rect x="92" y="48" width="136" height="24" fill="#dfeaea" stroke="#8fb3b4" strokeWidth="1.2" />
      <Label x={206} y={64}>Bar</Label>
      <T x={48} y={126} /><T x={98} y={132} /><T x={148} y={132} /><T x={198} y={132} /><T x={244} y={110} />
      <rect x="280" y="92" width="20" height="66" rx="4" fill="#bfe5e4" />
      <Label x={40} y={74}>Giriş</Label>
    </>
  ),
};

export function FloorPlan({ plan, outlets, selected, onSelect }: { plan: PlanKind; outlets: Outlet[]; selected: number; onSelect: (n: number) => void }) {
  return (
    <div className="relative aspect-[320/200] w-full">
      <svg viewBox="0 0 320 200" className="absolute inset-0 h-full w-full" fill="none" role="img" aria-label="Mekanın krokisi">
        {PLANS[plan]}
      </svg>
      {outlets.filter((o) => o.x !== undefined).map((o) => (
        <button
          key={o.n}
          type="button"
          aria-label={`${o.n} numaralı priz: ${o.spot}`}
          aria-pressed={o.n === selected}
          onClick={() => onSelect(o.n)}
          style={{ left: `${o.x}%`, top: `${o.y}%` }}
          className={`plate sm absolute -translate-x-1/2 -translate-y-1/2 ${o.proof ? "" : "unproven"} ${
            o.n === selected ? "ring-[3px] ring-tq-bright" : ""
          }`}
        >
          {o.n}
        </button>
      ))}
    </div>
  );
}
