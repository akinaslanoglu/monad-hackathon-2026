"use client";

import { useState } from "react";
import { type Scores, type Submission, leaderOf } from "@/lib/store";
import { type Venue, openTasks, targetKey } from "@/lib/venues";
import { PEERS_NEEDED } from "@/lib/verify";
import { Modal } from "./Modal";
import { VenuePhoto } from "./PhotoScene";
import { ManualApprove } from "./ProofFlow";
import { RewardPayout } from "./RewardPayout";
import { ReviewTrail } from "./ReviewTrail";
import { Button, CategoryIcon, CloseButton, Empty, PanelHeader } from "./ui";

// ─────────────────────────── İkinci doğrulama ───────────────────────────

export function VerifyBoard({
  submissions,
  venues,
  canPlay,
  voting,
  error,
  onVote,
  onApprove,
  onDemoVote,
  onPaid,
}: {
  submissions: Submission[];
  venues: Venue[];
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
  const [openId, setOpenId] = useState<number | null>(null);
  const opened = submissions.find((s) => s.id === openId);
  const others = submissions.filter((s) => !s.mine);
  const waiting = others.filter((s) => s.stage === "peers" && !s.voted);
  const voted = others.filter((s) => s.voted);
  const mine = submissions.filter((s) => s.mine);

  return (
    <div className="pb-6">
      <PanelHeader title="Doğrula">Wi-Fi bilgisini ve yapay zekanın emin olamadığı fotoğrafları {PEERS_NEEDED} farklı kullanıcı onaylar</PanelHeader>
      <div className="px-5 md:px-8">
        {!canPlay && waiting.length > 0 && <p className="mb-4 text-sm text-bad">Oy vermek için önce Hesaplar’dan cüzdanını ekle</p>}
        {error && <p role="alert" className="text-[13px] text-bad">{error}</p>}
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {waiting.map((s) => (
          <article key={s.id} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
            <button type="button" onClick={() => setOpenId(s.id)} className="group flex-1 text-left -outline-offset-2">
              <VenuePhoto photo={s.photo} scene={s.scene} alt="" className="block h-56 w-full" />
              <span className="block px-5 pt-5">
                <span className="block text-[17px] font-medium leading-6 transition-colors duration-150 group-hover:text-tq-deep">{question(s, s.venueName)}</span>
                {claimText(s) && <span className="mt-1 block break-words text-[15px] leading-6">{claimText(s)}</span>}
                <span className="block text-sm leading-5 text-soft">{sender(s)} · {s.yes}/{PEERS_NEEDED} onay</span>
                <span className="mt-2 block text-sm font-medium leading-5 text-tq-deep">İncele</span>
              </span>
            </button>
            <div className="p-5 pt-4"><VoteButtons s={s} disabled={!canPlay || voting} onVote={onVote} /></div>
          </article>
        ))}
        </div>
        {waiting.length === 0 && <Empty>Oyunu bekleyen fotoğraf yok</Empty>}

        {voted.length > 0 && (
          <section>
            <h2 className="mb-3 mt-8 text-lg font-medium">Oyladıkların</h2>
            <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
              {voted.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => setOpenId(s.id)} className="flex w-full items-center gap-4 px-4 py-3 text-left -outline-offset-2 transition-colors duration-150 hover:bg-raised">
                    <VenuePhoto photo={s.photo} scene={s.scene} alt="" className="size-12 shrink-0 rounded-lg" />
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-medium leading-6">{s.title}</span>
                      <span className="block truncate text-sm leading-5 text-soft">{s.venueName} · {stageText(s)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {mine.length > 0 && (
          <section>
            <h2 className="mb-3 mt-8 text-lg font-medium">Gönderdiklerin</h2>
            <div className="grid items-start gap-3 lg:grid-cols-2">
              {mine.map((s) => <MineCard key={s.id} s={s} venue={s.venueName} onApprove={onApprove} onDemoVote={onDemoVote} onPaid={onPaid} />)}
            </div>
          </section>
        )}
      </div>
      {opened && (
        <Modal label={opened.title} page={String(opened.id)} onClose={() => setOpenId(null)}>
          <Review s={opened} venue={venues.find((v) => v.id === opened.venueId)} canPlay={canPlay} voting={voting} error={error} onVote={onVote} onClose={() => setOpenId(null)} />
        </Modal>
      )}
    </div>
  );
}

function VoteButtons({ s, disabled, onVote }: { s: Submission; disabled: boolean; onVote: (id: number, yes: boolean) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button disabled={disabled} onClick={() => onVote(s.id, true)}>Evet, doğru</Button>
      <Button kind="quiet" disabled={disabled} onClick={() => onVote(s.id, false)}>Hayır, değil</Button>
    </div>
  );
}

/** Bir gönderimin büyük hali: fotoğraf, istenen, girilen bilgi ve inceleme. */
function Review({ s, venue, canPlay, voting, error, onVote, onClose }: {
  s: Submission;
  venue?: Venue;
  canPlay: boolean;
  voting: boolean;
  error: string | null;
  onVote: (id: number, yes: boolean) => void;
  onClose: () => void;
}) {
  const brief = venue && openTasks(venue).find((t) => targetKey(t.venueId, t.target) === targetKey(s.venueId, s.target))?.brief;
  const place = s.newVenue ?? venue;
  return (
    <div className="grid items-start gap-6 p-5 md:grid-cols-[3fr_2fr] md:gap-8 md:p-8">
      <div className="flex items-start justify-between gap-4 md:col-span-2">
        <div className="min-w-0">
          <h2 className="text-[28px] font-medium leading-9">{question(s, s.venueName)}</h2>
          <p className="text-[15px] leading-6 text-soft">{[place?.street, sender(s)].filter(Boolean).join(" · ")}</p>
        </div>
        <CloseButton label="Kapat" onClick={onClose} />
      </div>
      <VenuePhoto photo={s.photo} scene={s.scene} alt={`${s.by} kullanıcısının fotoğrafı`} className="block aspect-[4/3] w-full rounded-2xl" />
      <div className="space-y-6">
        {(brief || claimText(s)) && (
          <dl className="space-y-3 text-[15px] leading-6">
            {brief && <div><dt className="text-sm text-soft">İstenen</dt><dd>{brief}</dd></div>}
            {claimText(s) && <div><dt className="text-sm text-soft">Yazdığı bilgi</dt><dd className="break-words font-medium">{claimText(s)}</dd></div>}
          </dl>
        )}
        <ReviewTrail verdict={s.verdict} submission={s} />
        {s.sample && <p className="text-sm leading-5 text-soft">Bu bir örnek gönderim. Onaylanınca mekana işlenir, MON gönderilmez</p>}
        {s.stage === "peers" && !s.mine && !s.voted ? (
          <>
            {!canPlay && <p className="text-sm text-bad">Oy vermek için önce Hesaplar’dan cüzdanını ekle</p>}
            <VoteButtons s={s} disabled={!canPlay || voting} onVote={onVote} />
          </>
        ) : (
          <p role="status" className="text-[15px] font-medium leading-6 text-tq-deep">{s.voted && "Oyun kaydedildi. "}{stageText(s)}</p>
        )}
        {error && <p role="alert" className="text-sm text-bad">{error}</p>}
      </div>
    </div>
  );
}

const sender = (s: Submission) => (s.sample ? "Örnek gönderim" : `Gönderen ${s.by}`);

function question(s: Submission, venue: string) {
  if (s.target.type === "venue") return `${venue} haritada işaretlenen yerde mi?`;
  if (s.target.type === "outlet") return `${venue} içinde burada şarj oluyor mu?`;
  if (s.target.type === "wifi") return `${venue} Wi-Fi bilgisi doğru mu?`;
  if (s.target.type === "shot") return `${venue}: fotoğraf isteneni gösteriyor mu?`;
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
          {onApprove && s.stage !== "approved" && s.target.type !== "wifi" && <div className="mt-4"><ManualApprove onApprove={() => onApprove(s.id)} /></div>}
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
      <dl className="grid grid-cols-2 gap-4 px-5 md:px-8">
        <div className="rounded-2xl bg-tq-deep p-5 text-white">
          <dt className="text-sm text-white/85">Tuttuğun mekan</dt>
          <dd className="mt-2 text-[44px] font-medium leading-[48px] tabular-nums">{held}</dd>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-5">
          <dt className="text-sm text-soft">Hak edilen MON</dt>
          <dd className="mt-2 text-[44px] font-medium leading-[48px] tabular-nums">{mon.toFixed(2)}</dd>
        </div>
      </dl>
      <h2 className="px-5 pb-3 pt-8 text-lg font-medium md:px-8">Mekanlara göre puanlar</h2>
      <ul className="mx-5 mb-8 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface md:mx-8">
        {venues.filter((v) => scores[v.id]).map((v) => {
          const points = scores[v.id];
          const leader = leaderOf(points);
          const me = points?.me ?? 0;
          return (
            <li key={v.id}>
              <button type="button" onClick={() => onOpen(v.id)} className="flex w-full items-center gap-4 px-5 py-4 text-left transition-colors duration-150 hover:bg-raised">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-tq text-white"><CategoryIcon category={v.category} size={22} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-medium leading-6">{v.name}</span>
                  <span className={`block truncate text-sm leading-5 ${leader?.[0] === "me" ? "text-tq-deep" : "text-soft"}`}>
                    {!leader ? "Sahipsiz" : leader[0] === "me" ? "Sende" : `${leader[0]} tutuyor, ${leader[1]} puan`}
                  </span>
                </span>
                <span className="shrink-0 text-base tabular-nums">{me} puanın</span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
