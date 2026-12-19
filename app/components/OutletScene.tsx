import type { ReactNode } from "react";
import type { SceneKind } from "@/lib/venues";

/** Türkiye'de kullanılan topraklı (F tipi) priz, merkezden çizilir. */
function Socket({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-20" y="-17" width="42" height="42" rx="5" fill="#1b2b2c" opacity="0.16" />
      <rect x="-21" y="-21" width="42" height="42" rx="5" fill="#fbfaf6" stroke="#cfcabd" strokeWidth="0.8" />
      <circle r="15" fill="#ece9e0" stroke="#d3cec1" strokeWidth="0.8" />
      <path d="M-13 -3A13.4 13.4 0 0 1 13 -3" fill="none" stroke="#b9b3a4" strokeWidth="1.6" />
      <circle cx="-5.5" r="2.3" fill="#2a2f2f" />
      <circle cx="5.5" r="2.3" fill="#2a2f2f" />
      <rect x="-2" y="-15" width="4" height="5" rx="1" fill="#a9aca8" />
      <rect x="-2" y="10" width="4" height="5" rx="1" fill="#a9aca8" />
    </g>
  );
}

const Floor = ({ fill = "#b98d62" }: { fill?: string }) => (
  <>
    <rect y="168" width="320" height="32" fill={fill} />
    <path d="M0 179H320M0 190H320M60 168V179M170 168V179M270 168V179M110 179V190M230 179V190" stroke="#000" strokeOpacity="0.12" />
    <rect y="162" width="320" height="6" fill="#f2eee4" />
  </>
);

const SCENES: Record<SceneKind, ReactNode> = {
  window: (
    <>
      <rect width="320" height="200" fill="#e6dfd0" />
      <rect x="32" y="-10" width="156" height="104" fill="#faf8f2" />
      <rect x="40" y="-10" width="140" height="96" fill="#a9d7de" />
      <path d="M40 62C62 50 78 58 96 48S142 40 180 54V86H40Z" fill="#6f9e8a" />
      <path d="M108 -10V86" stroke="#faf8f2" strokeWidth="6" />
      <rect x="26" y="90" width="168" height="8" rx="1" fill="#fffdf8" />
      <path d="M188 98L286 168H120L84 98Z" fill="#fff6d8" opacity="0.4" />
      <Floor />
      <Socket x={112} y={130} />
      <rect x="208" y="104" width="112" height="9" rx="2" fill="#8a5f3c" />
      <rect x="222" y="113" width="6" height="70" fill="#5f432c" />
      <path d="M244 104V92H262V104Z" fill="#fdfdfb" />
      <path d="M262 95H267V101H262" fill="none" stroke="#fdfdfb" strokeWidth="2" />
    </>
  ),
  bench: (
    <>
      <rect width="320" height="200" fill="#cfdcd8" />
      <rect y="0" width="320" height="26" fill="#b7c9c4" />
      <Floor fill="#a98762" />
      <rect x="18" y="86" width="284" height="52" rx="8" fill="#1f7377" />
      <path d="M89 88V136M160 88V136M231 88V136" stroke="#155558" strokeWidth="2" />
      <rect x="10" y="128" width="300" height="26" rx="7" fill="#2a8a8d" />
      <rect x="18" y="154" width="284" height="18" fill="#6d4c31" />
      <path d="M228 96L264 90L272 126L234 130Z" fill="#e8c67a" />
      <Socket x={92} y={56} />
    </>
  ),
  counter: (
    <>
      <rect width="320" height="200" fill="#e9e3d6" />
      <rect y="46" width="320" height="122" fill="#9a6d46" />
      <path d="M0 46H320M40 60V168M80 60V168M120 60V168M160 60V168M200 60V168M240 60V168M280 60V168" stroke="#000" strokeOpacity="0.14" />
      <Floor fill="#8d8b84" />
      <rect y="34" width="320" height="14" fill="#f5f3ee" />
      <rect y="48" width="320" height="5" fill="#000" opacity="0.18" />
      <path d="M38 34V14Q38 10 42 10H58Q62 10 62 14V34Z" fill="#d7eceb" opacity="0.9" />
      <path d="M41 34V20H59V34Z" fill="#5b3a24" opacity="0.75" />
      <Socket x={138} y={104} />
      <Socket x={180} y={104} />
      <ellipse cx="262" cy="92" rx="34" ry="7" fill="#24393b" />
      <path d="M240 96L230 184M284 96L294 184M236 146H288" stroke="#24393b" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  column: (
    <>
      <rect width="320" height="200" fill="#dfe6e2" />
      <Floor fill="#9f9a8e" />
      <rect x="100" width="118" height="176" fill="#b0603f" />
      {Array.from({ length: 11 }, (_, i) => (
        <path
          key={i}
          d={`M100 ${i * 16}H218 ${i % 2 ? `M130 ${i * 16}v16M170 ${i * 16}v16M210 ${i * 16}v16` : `M112 ${i * 16}v16M150 ${i * 16}v16M190 ${i * 16}v16`}`}
          stroke="#dcb9a2"
          strokeWidth="1.6"
        />
      ))}
      <rect x="206" width="12" height="176" fill="#000" opacity="0.14" />
      <Socket x={156} y={116} />
      <path d="M248 150H288L282 184H254Z" fill="#e6e2d8" />
      <path d="M268 150C266 120 250 108 240 104C252 102 264 110 268 124C268 104 276 88 292 82C290 100 280 116 270 128C280 120 294 118 302 124C292 126 276 134 270 150Z" fill="#2f7d5b" />
    </>
  ),
  floor: (
    <>
      <rect width="320" height="200" fill="#b78a5e" />
      <path d="M0 24H320M0 62H320M0 104H320M0 150H320M70 0V24M210 0V24M130 24V62M280 24V62M50 62V104M200 62V104M100 104V150M260 104V150M170 150V200" stroke="#000" strokeOpacity="0.16" strokeWidth="1.5" />
      <path d="M0 0H320V16H0Z" fill="#2c1c10" opacity="0.28" />
      <rect x="14" y="0" width="18" height="136" fill="#24393b" />
      <rect x="288" y="0" width="18" height="136" fill="#24393b" />
      <rect x="92" y="60" width="136" height="88" rx="6" fill="#1b2b2c" opacity="0.2" />
      <rect x="90" y="56" width="136" height="88" rx="6" fill="#b4bab8" />
      <rect x="97" y="63" width="122" height="74" rx="3" fill="#4c5857" />
      <Socket x={130} y={100} />
      <Socket x={186} y={100} />
    </>
  ),
};

const SCENE_ALT: Record<SceneKind, string> = {
  window: "pencere altında, duvarda priz",
  bench: "sedirin üstünde, duvarda priz",
  counter: "bar tezgahının altında ikili priz",
  column: "tuğla kolonda priz",
  floor: "yerdeki kutuda ikili priz",
};

export function OutletScene({ kind, className }: { kind: SceneKind; className?: string }) {
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" className={className} role="img" aria-label={`Temsili çizim: ${SCENE_ALT[kind]}`}>
      {SCENES[kind]}
    </svg>
  );
}

/** Gerçek fotoğraf varsa onu, yoksa temsili çizimi gösterir. */
export function OutletPhoto({ photo, scene, alt, className }: { photo?: string; scene?: SceneKind; alt: string; className?: string }) {
  if (photo) {
    // eslint-disable-next-line @next/next/no-img-element -- yerel blob: adresi, next/image işleyemez
    return <img src={photo} alt={alt} className={`object-cover ${className ?? ""}`} />;
  }
  return <OutletScene kind={scene ?? "window"} className={className} />;
}
