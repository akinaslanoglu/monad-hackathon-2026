"use client";

import { useState } from "react";
import { type Scores, type Submission, leaderOf } from "@/lib/store";
import { type Task, type Venue, targetKey } from "@/lib/venues";
import { PEERS_NEEDED } from "@/lib/verify";
import { VenuePhoto } from "./PhotoScene";
import { ManualApprove } from "./ProofFlow";
import { RewardPayout } from "./RewardPayout";
import { ReviewTrail } from "./ReviewTrail";
import { TaskCard } from "./TaskCard";
import { Button, Empty, PanelHeader } from "./ui";

const nameOf = (venues: Venue[], id: string) => venues.find((v) => v.id === id)?.name ?? "";

// ─────────────────────────── Görevler ───────────────────────────

export function TaskBoard({ tasks, venues, onProve }: { tasks: Task[]; venues: Venue[]; onProve: (t: Task) => void }) {
  const sorted = [...tasks].sort((a, b) => Number(b.reward) - Number(a.reward));
  return (
    <>
      <PanelHeader title="Görevler">Mekanların eksik bilgisini fotoğrafla tamamla</PanelHeader>
      <ul className="space-y-3 px-5 pb-6">
        {sorted.map((t) => (
          <li key={targetKey(t.venueId, t.target)}>
            <TaskCard task={t} venueName={nameOf(venues, t.venueId)} onProve={onProve} />
          </li>
        ))}
      </ul>
      {tasks.length === 0 && <div className="p-5"><Empty>Açık görev yok</Empty></div>}
    </>
  );
}

// ─────────────────────────── İkinci doğrulama ───────────────────────────

export function VerifyBoard({
  submissions,
  canPlay,
  voting,
  error,
  onVote,
  onApprove,
  onDemoVote,
  onPaid,
}: {
  submissions: Submission[];
  canPlay: boolean;
  /** Oy gönderiliyor */
  voting: boolean;
  error: string | null;
  onVote: (id: number, yes: boolean) => void;
  /** Yalnızca sunum onayı açıksa verilir */
  onApprove?: (id: number) => Promise<void>;
  /** Yalnızca demo modunda verilir */
  onDemoVote?: (id: number) => void;
  onPaid: (id: number, tx: string) => Promise<void>;
}) {
  const others = submissions.filter((s) => !s.mine);
  const waiting = others.filter((s) => s.stage === "peers" && !s.voted);
  const voted = others.filter((s) => s.voted);
  const mine = submissions.filter((s) => s.mine);

  return (
    <div className="pb-6">
      <PanelHeader title="Doğrula">İnternette fotoğrafı olmayan mekanlarda karar kullanıcıların, ödül için {PEERS_NEEDED} onay gerekir</PanelHeader>
      <div className="space-y-4 px-5">
        {!canPlay && waiting.length > 0 && <p className="text-[13px] text-bad">Oy vermek için cüzdanını bağla ve doğrula</p>}
        {error && <p role="alert" className="text-[13px] text-bad">{error}</p>}
        {waiting.map((s) => (
          <article key={s.id} className="overflow-hidden rounded-2xl border border-line bg-surface">
            <VenuePhoto photo={s.photo} scene={s.scene} alt={`${s.by} kullanıcısının kanıtı`} className="block h-44 w-full" />
            <div className="p-4">
              <h2 className="text-[15px] font-medium leading-6">{question(s, s.venueName)}</h2>
              <p className="text-[13px] leading-5 text-soft">
                Gönderen {s.by} · {s.yes}/{PEERS_NEEDED} onay
              </p>
              {claimText(s) && <p className="mt-1 break-words text-sm leading-5">{claimText(s)}</p>}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button disabled={!canPlay || voting} onClick={() => onVote(s.id, true)}>Evet, doğru</Button>
                <Button kind="quiet" disabled={!canPlay || voting} onClick={() => onVote(s.id, false)}>Hayır, değil</Button>
              </div>
            </div>
          </article>
        ))}
        {waiting.length === 0 && <Empty>Oyunu bekleyen fotoğraf yok</Empty>}

        {voted.length > 0 && (
          <section>
            <h2 className="mb-2 mt-6 text-[15px] font-medium">Oyladıkların</h2>
            <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
              {voted.map((s) => (
                <li key={s.id} className="px-4 py-3">
                  <p className="text-sm leading-5">{s.venueName}, {s.title.toLocaleLowerCase("tr")}</p>
                  <p className="text-[13px] leading-5 text-soft">{stageText(s)}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {mine.length > 0 && (
          <section>
            <h2 className="mb-2 mt-6 text-[15px] font-medium">Gönderdiklerin</h2>
            <div className="space-y-2">
              {mine.map((s) => <MineCard key={s.id} s={s} venue={s.venueName} onApprove={onApprove} onDemoVote={onDemoVote} onPaid={onPaid} />)}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function question(s: Submission, venue: string) {
  if (s.target.type === "venue") return `${venue} haritada işaretlenen yerde mi?`;
  if (s.target.type === "outlet") return `${venue} içindeki ${s.target.n} numaralı priz burası mı?`;
  return `${venue} için bu bilgi doğru mu?`;
}

/** Oylanan bilgi: görmeden doğru olup olmadığına karar verilemez. */
function claimText({ claim }: Submission) {
  return claim.ssid ? `Ağ: ${claim.ssid}, şifre: ${claim.pass}` : claim.text;
}

function stageText(s: Submission) {
  if (s.stage === "approved") return s.manual ? "Elle onaylandı" : "Onaylandı";
  if (s.stage === "rejected") return "Reddedildi";
  return `${s.yes}/${PEERS_NEEDED} onay, bekliyor`;
}

function MineCard({ s, venue, onApprove, onDemoVote, onPaid }: { s: Submission; venue: string; onApprove?: (id: number) => Promise<void>; onDemoVote?: (id: number) => void; onPaid: (id: number, tx: string) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-2xl border border-line bg-surface">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 p-3 text-left">
        <VenuePhoto photo={s.photo} scene={s.scene} alt="" className="size-12 shrink-0 rounded-lg" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium leading-5">{s.title}</span>
          <span className="block truncate text-[13px] leading-5 text-soft">{venue} · {stageText(s)}</span>
        </span>
        <span className="shrink-0 text-sm font-medium tabular-nums text-tq-deep">{s.reward} MON</span>
      </button>
      {open && (
        <div className="border-t border-line p-4">
          <ReviewTrail verdict={s.verdict} submission={s} />
          {s.stage === "peers" && onDemoVote && (
            <Button kind="quiet" className="mt-4 w-full" onClick={() => onDemoVote(s.id)}>Demo: bir kişi onaylasın</Button>
          )}
          {onApprove && s.stage !== "approved" && <div className="mt-4"><ManualApprove onApprove={() => onApprove(s.id)} /></div>}
          {s.stage === "approved" && <div className="mt-4"><RewardPayout submission={s} onPaid={(tx) => onPaid(s.id, tx)} /></div>}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────── Hakimiyet ───────────────────────────

export function TerritoryBoard({
  scores,
  venues,
  submissions,
  onOpen,
}: {
  scores: Scores;
  venues: Venue[];
  submissions: Submission[];
  onOpen: (id: string) => void;
}) {
  const earned = submissions.filter((s) => s.mine && s.stage === "approved");
  const mon = earned.reduce((sum, s) => sum + Number(s.reward), 0);
  const held = Object.values(scores).filter((c) => leaderOf(c)?.[0] === "me").length;

  return (
    <>
      <PanelHeader title="Hakimiyet">Onaylanan her kanıt o mekanda puan kazandırır, en çok puanı olan mekanı tutar</PanelHeader>
      <dl className="grid grid-cols-2 gap-3 px-5">
        <div className="rounded-2xl bg-tq-deep p-4 text-white">
          <dt className="text-[13px] text-white/85">Tuttuğun mekan</dt>
          <dd className="mt-2 text-[32px] font-medium leading-8 tabular-nums">{held}</dd>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4">
          <dt className="text-[13px] text-soft">Hak edilen MON</dt>
          <dd className="mt-2 text-[32px] font-medium leading-8 tabular-nums">{mon.toFixed(2)}</dd>
        </div>
      </dl>
      <h2 className="px-5 pb-2 pt-6 text-[15px] font-medium">Mekanlara göre puanlar</h2>
      <ul className="border-t border-line">
        {venues.filter((v) => scores[v.id]).map((v) => {
          const points = scores[v.id];
          const leader = leaderOf(points);
          const me = points?.me ?? 0;
          return (
            <li key={v.id} className="border-b border-line">
              <button type="button" onClick={() => onOpen(v.id)} className="flex w-full items-center gap-3 px-5 py-3 text-left transition-colors duration-150 hover:bg-raised">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium leading-5">{v.name}</span>
                  <span className={`block truncate text-[13px] leading-5 ${leader?.[0] === "me" ? "text-tq-deep" : "text-soft"}`}>
                    {!leader ? "Sahipsiz" : leader[0] === "me" ? "Sende" : `${leader[0]} tutuyor, ${leader[1]} puan`}
                  </span>
                </span>
                <span className="shrink-0 text-sm tabular-nums">{me} puanın</span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
