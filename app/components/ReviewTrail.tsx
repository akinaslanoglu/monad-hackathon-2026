"use client";

import { Check, Circle, LoaderCircle, Minus, X } from "lucide-react";
import type { ReactNode } from "react";
import type { Submission } from "@/lib/store";
import { FAIL_SCORE, PASS_SCORE, PEERS_NEEDED, type Verdict } from "@/lib/verify";

type Mark = "ok" | "bad" | "note" | "wait" | "busy";

const MARKS: Record<Mark, ReactNode> = {
  ok: <Check size={16} strokeWidth={2.25} className="text-tq" aria-label="Geçti" />,
  bad: <X size={16} strokeWidth={2.25} className="text-bad" aria-label="Kaldı" />,
  note: <Minus size={16} strokeWidth={2.25} className="text-soft" aria-label="Yok" />,
  wait: <Circle size={16} strokeWidth={1.75} className="text-faint" aria-label="Bekliyor" />,
  busy: <LoaderCircle size={16} strokeWidth={2} className="animate-spin text-tq motion-reduce:animate-none" aria-label="İnceleniyor" />,
};

function Line({ mark, label, value }: { mark: Mark; label: string; value?: string }) {
  return (
    <li className="flex items-center gap-2 text-sm leading-6">
      {MARKS[mark]}
      <span className={`flex-1 ${mark === "wait" ? "text-faint" : ""}`}>{label}</span>
      {value && <span className="tabular-nums text-soft">{value}</span>}
    </li>
  );
}

function Step({ n, title, active, children }: { n: number; title: string; active: boolean; children: ReactNode }) {
  return (
    <li className="relative pb-5 pl-10 last:pb-0 [&:not(:last-child)]:before:absolute [&:not(:last-child)]:before:bottom-0 [&:not(:last-child)]:before:left-[12px] [&:not(:last-child)]:before:top-7 [&:not(:last-child)]:before:w-px [&:not(:last-child)]:before:bg-line">
      <span className={`plate sm absolute left-0 top-0 ${active ? "" : "unproven"}`}>{n}</span>
      <h3 className="pt-0.5 text-[15px] font-medium leading-6">{title}</h3>
      <div className="mt-1">{children}</div>
    </li>
  );
}

/** Fotoğrafın ödüle kadar geçtiği yol: yapay zeka, gerekirse iki kişi, ödül. */
export function ReviewTrail({ verdict, revealed = 5, submission }: { verdict: Verdict; revealed?: number; submission?: Submission }) {
  const at = (i: number, mark: Mark): Mark => (revealed > i ? mark : revealed === i ? "busy" : "wait");
  const pass = (n: number): Mark => (n >= FAIL_SCORE ? "ok" : "bad");
  const stage = submission?.stage;
  const needsPeers = !!submission && !submission.manual && (stage === "peers" || submission.yes + submission.no > 0);
  const yes = submission?.yes ?? 0;

  return (
    <ol>
      <Step n={1} title="Yapay zeka incelemesi" active={verdict.checked !== false}>
        {verdict.checked === false ? (
          <p className="text-sm leading-5 text-soft">{verdict.byPeople ? "Wi-Fi bilgisini yapay zeka incelemez" : "Yapay zeka kapalı olduğu için fotoğraf incelenmedi"}</p>
        ) : (
          <>
            <ul>
              <Line mark={at(0, pass(verdict.constraint))} label="İstenen yer karede" value={revealed > 0 ? `%${verdict.constraint}` : undefined} />
              <Line mark={at(1, pass(verdict.place))} label="Haritadaki konumla uyumlu" value={revealed > 1 ? `%${verdict.place}` : undefined} />
              <Line mark={at(2, pass(verdict.truth))} label="Orada çekilmiş, ekrandan değil" value={revealed > 2 ? `%${verdict.truth}` : undefined} />
              <Line
                mark={at(3, verdict.webRefs ? "ok" : "note")}
                label="İnternetteki fotoğraflarla eşleşme"
                value={revealed > 3 ? (verdict.webRefs ? `${verdict.webRefs}` : "yok") : undefined}
              />
            </ul>
            {revealed > 4 && (
              <div className="mt-2">
                <div className="flex items-baseline justify-between text-[13px] text-soft">
                  <span>Ödül skoru</span>
                  <span className={`text-xl font-medium tabular-nums ${verdict.score >= PASS_SCORE ? "text-tq-deep" : "text-ink"}`}>%{verdict.score}</span>
                </div>
                <div className="relative mt-1 h-2 rounded bg-raised">
                  <div className={`h-full rounded ${verdict.score >= PASS_SCORE ? "bg-tq-bright" : "bg-faint"}`} style={{ width: `${verdict.score}%` }} />
                  <span className="absolute -bottom-1 -top-1 w-0.5 bg-ink" style={{ left: `${PASS_SCORE}%` }} />
                </div>
                <p className="mt-1 text-right text-xs text-soft">Eşik %{PASS_SCORE}</p>
                {verdict.reason && <p className="mt-2 text-[13px] leading-5 text-soft">{verdict.reason}</p>}
              </div>
            )}
          </>
        )}
      </Step>

      <Step n={2} title="İki kişinin onayı" active={needsPeers}>
        {!submission ? (
          <p className="text-sm text-faint">Skora göre belli olacak</p>
        ) : !needsPeers ? (
          <p className="text-sm text-soft">{submission.manual ? "Sunum için elle onaylandı" : stage === "rejected" ? "Yapay zeka reddettiği için oylanmadı" : "Gerek kalmadı, skor eşiği geçti"}</p>
        ) : (
          <>
            <p className="text-sm leading-5 text-soft">
              {verdict.checked === false
                ? "İki farklı kullanıcı onaylayınca ödül gönderilir"
                : verdict.located === false
                  ? "Konumun doğrulanamadı, karar kullanıcılarda"
                  : verdict.webRefs === 0 && verdict.score >= PASS_SCORE
                  ? "İnternette eşleşen fotoğraf bulunamadı, karar kullanıcılarda"
                  : "Skor eşiğin altında, karar kullanıcılarda"}
            </p>
            <ul className="mt-1">
              {Array.from({ length: PEERS_NEEDED }, (_, i) => (
                <Line key={i} mark={i < yes ? "ok" : "wait"} label={i < yes ? `${i + 1}. kişi onayladı` : `${i + 1}. kişi bekleniyor`} />
              ))}
              {submission.no > 0 && <Line mark="bad" label={`${submission.no} kişi reddetti`} />}
            </ul>
          </>
        )}
      </Step>

      <Step n={3} title="Ödül" active={stage === "approved"}>
        {stage === "approved" ? (
          <p className="text-sm leading-5">
            <span className="font-medium text-tq-deep">{submission!.reward} MON</span> ve bu mekanda {submission!.points} puan kazanıldı
          </p>
        ) : stage === "rejected" ? (
          <p className="text-sm text-bad">Kanıt reddedildi, ödül verilmedi</p>
        ) : (
          <p className="text-sm text-faint">Onaydan sonra açılır</p>
        )}
      </Step>
    </ol>
  );
}
