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

const AWNINGS = ["#0b7c80", "#b4532f", "#39603d", "#8a3b4a"];

/** Dış cephe: tabelada mekanın kendi adı yazar. */
function Facade({ name }: { name: string }) {
  const awning = AWNINGS[name.length % AWNINGS.length];
  return (
    <>
      <rect width="320" height="200" fill="#d9cfbd" />
      <path d="M0 28H320M0 12H320M40 0V12M120 0V12M200 0V12M280 0V12M80 12V28M160 12V28M240 12V28" stroke="#000" strokeOpacity="0.08" />
      <rect y="176" width="320" height="24" fill="#a9a69d" />
      <path d="M0 176H320M64 176L52 200M150 176L146 200M236 176L244 200" stroke="#000" strokeOpacity="0.15" />
      <rect x="28" y="38" width="264" height="138" fill="#2b3f41" />
      <rect x="38" y="90" width="112" height="72" fill="#f3d9a4" />
      <rect x="216" y="90" width="66" height="72" fill="#f3d9a4" />
      <path d="M94 90V162M249 90V162" stroke="#2b3f41" strokeWidth="4" />
      <path d="M52 162V136H80V162M108 162V136H136V162M226 162V138H242V162" fill="none" stroke="#8a5f3c" strokeWidth="4" />
      <circle cx="66" cy="104" r="6" fill="#fff8e2" /><circle cx="122" cy="104" r="6" fill="#fff8e2" /><circle cx="266" cy="104" r="6" fill="#fff8e2" />
      <rect x="160" y="88" width="46" height="88" fill="#5f432c" />
      <rect x="166" y="94" width="34" height="52" fill="#f3d9a4" />
      <circle cx="199" cy="152" r="2.5" fill="#e8c67a" />
      <rect x="28" y="38" width="264" height="28" fill="#1b2b2c" />
      <text x="160" y="58" textAnchor="middle" fontSize="18" fontWeight="600" fill="#fbfaf6" style={{ fontFamily: "var(--font-barlow)" }}>{name}</text>
      <path d="M22 66H298L308 88H12Z" fill={awning} />
      <path d="M61 66L55 88H98L101 66ZM140 66L139 88H181L180 66ZM219 66L222 88H265L259 66Z" fill="#fbfaf6" opacity="0.9" />
      <path d="M8 178L12 150H34L38 178Z" fill="#b4714a" />
      <path d="M23 152C12 140 10 126 14 116C20 124 22 130 23 138C25 126 30 118 36 114C38 128 34 142 23 152Z" fill="#2f7d5b" />
    </>
  );
}

const MENU_ROWS = [0, 1, 2, 3, 4, 5];

const SCENES: Record<Exclude<SceneKind, "facade">, ReactNode> = {
  menu: (
    <>
      <rect width="320" height="200" fill="#9a6d46" />
      <path d="M0 50H320M0 100H320M0 150H320" stroke="#000" strokeOpacity="0.14" />
      <rect x="66" y="22" width="196" height="160" rx="4" fill="#000" opacity="0.2" />
      <rect x="62" y="16" width="196" height="160" rx="4" fill="#fbfaf6" />
      <path d="M160 16V176" stroke="#d8d2c4" strokeWidth="1.5" />
      <rect x="80" y="28" width="48" height="7" rx="1" fill="#0b7c80" /><rect x="178" y="28" width="40" height="7" rx="1" fill="#0b7c80" />
      {MENU_ROWS.map((i) => (
        <g key={i} fill="#4a5556">
          <rect x="80" y={48 + i * 20} width={38 + ((i * 13) % 14)} height="4" rx="1" /><rect x="138" y={48 + i * 20} width="12" height="4" rx="1" />
          <rect x="178" y={48 + i * 20} width={34 + ((i * 9) % 16)} height="4" rx="1" /><rect x="234" y={48 + i * 20} width="12" height="4" rx="1" />
        </g>
      ))}
      <circle cx="292" cy="64" r="27" fill="#fdfdfb" /><circle cx="292" cy="64" r="19" fill="#5b3a24" /><circle cx="292" cy="64" r="19" fill="none" stroke="#d9b98c" strokeWidth="3" />
    </>
  ),
  // Yazılar, lib/game.ts'teki örnek Wi-Fi gönderimiyle aynıdır.
  wifi: (
    <>
      <rect width="320" height="200" fill="#9a6d46" />
      <path d="M0 50H320M0 100H320M0 150H320" stroke="#000" strokeOpacity="0.14" />
      <rect x="66" y="42" width="196" height="122" rx="6" fill="#000" opacity="0.2" />
      <rect x="62" y="36" width="196" height="122" rx="6" fill="#fbfaf6" />
      <path d="M144 66A23 23 0 0 1 176 66M150 73A14 14 0 0 1 170 73" fill="none" stroke="#0b7c80" strokeWidth="4" strokeLinecap="round" />
      <circle cx="160" cy="81" r="3.5" fill="#0b7c80" />
      <g fill="#1b2b2c" textAnchor="middle" fontWeight="600">
        <text x="160" y="112" fontSize="17">Otak14</text>
        <text x="160" y="138" fontSize="17">erciyes-3917</text>
      </g>
      <circle cx="296" cy="40" r="27" fill="#fdfdfb" /><circle cx="296" cy="40" r="19" fill="#5b3a24" />
    </>
  ),
  tables: (
    <>
      <rect width="320" height="200" fill="#dbe6e4" />
      <rect x="20" y="16" width="120" height="66" fill="#a9d7de" stroke="#faf8f2" strokeWidth="6" />
      <path d="M80 16V82" stroke="#faf8f2" strokeWidth="5" />
      <rect x="176" y="30" width="124" height="6" fill="#8a5f3c" />
      <path d="M184 30V14H192V30M194 30V10H204V30M207 30V16H213V30M262 30V12H272V30M274 30V18H282V30" fill="#b4532f" stroke="#dbe6e4" />
      <Floor fill="#b98d62" />
      <path d="M232 0V50" stroke="#24393b" strokeWidth="2" /><path d="M214 64C214 54 222 48 232 48S250 54 250 64Z" fill="#0b7c80" />
      <rect x="34" y="112" width="252" height="9" rx="2" fill="#8a5f3c" />
      <path d="M52 121V186M268 121V186" stroke="#5f432c" strokeWidth="7" />
      <path d="M78 112L72 84H112L118 112Z" fill="#24393b" /><rect x="78" y="109" width="54" height="3" fill="#53686a" />
      <path d="M190 112L184 84H224L230 112Z" fill="#24393b" /><rect x="190" y="109" width="54" height="3" fill="#53686a" />
      <path d="M146 112V100H160V112Z" fill="#fdfdfb" />
      <path d="M84 142H120M90 142V186M114 142V186M196 142H232M202 142V186M226 142V186" stroke="#24393b" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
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
  facade: "mekanın girişi ve tabelası",
  menu: "masada açık menü",
  wifi: "masada Wi-Fi adı ve şifresi yazan kart",
  tables: "çalışma masaları ve oturma düzeni",
  window: "pencere altında, duvarda priz",
  bench: "sedirin üstünde, duvarda priz",
  counter: "bar tezgahının altında ikili priz",
  column: "tuğla kolonda priz",
  floor: "yerdeki kutuda ikili priz",
};

export function PhotoScene({ kind, name = "", className }: { kind: SceneKind; name?: string; className?: string }) {
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio={kind === "facade" ? "xMidYMin slice" : "xMidYMid slice"} className={className} role="img" aria-label={`Temsili çizim: ${SCENE_ALT[kind]}`}>
      {kind === "facade" ? <Facade name={name} /> : SCENES[kind]}
    </svg>
  );
}

/** Gerçek fotoğraf varsa onu, yoksa temsili çizimi gösterir. */
export function VenuePhoto({ photo, scene, name, alt, className }: { photo?: string; scene?: SceneKind; name?: string; alt: string; className?: string }) {
  if (photo) {
    // eslint-disable-next-line @next/next/no-img-element -- yerel blob: adresi, next/image işleyemez
    return <img src={photo} alt={alt} className={`object-cover ${className ?? ""}`} />;
  }
  return <PhotoScene kind={scene ?? "window"} name={name} className={className} />;
}
