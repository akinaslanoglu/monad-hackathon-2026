"use client";

import { ArrowLeft, Camera } from "lucide-react";
import { type FormEvent, useState } from "react";
import type { Claim, Submission } from "@/lib/store";
import { type Task, TRAIT_LABEL, type Venue } from "@/lib/venues";
import { type DemoCase, type Verdict, inspect } from "@/lib/verify";
import { ReviewTrail } from "./ReviewTrail";
import { Button, Field, inputClass } from "./ui";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function ProofFlow({
  task,
  venue,
  submissions,
  onBack,
  onSubmit,
  onDemoVote,
  onDone,
}: {
  task: Task;
  venue: Venue;
  submissions: Submission[];
  onBack: () => void;
  onSubmit: (p: { photo: string; claim: Claim; verdict: Verdict }) => number;
  onDemoVote: (id: number) => void;
  onDone: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [claim, setClaim] = useState<Claim>({});
  const [shot, setShot] = useState<DemoCase>("real");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [revealed, setRevealed] = useState(0);
  const [sentId, setSentId] = useState<number | null>(null);
  const sent = submissions.find((s) => s.id === sentId);

  const { target } = task;
  const isNewOutlet = target.type === "outlet" && !venue.outlets.some((o) => o.n === target.n);

  const cases: [DemoCase, string][] = [
    ["real", "Mekanda çekilmiş"],
    ...(venue.webRefs > 0 || target.type === "venue" ? [["unknown", "İnternette izi yok"] as [DemoCase, string]] : []),
    ["elsewhere", "Başka konumda"],
    ["screen", "Ekrandan çekilmiş"],
  ];

  function pick(f: File | undefined) {
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      setError("Bu dosya fotoğraf değil, JPG veya PNG seç");
      return;
    }
    if (preview) URL.revokeObjectURL(preview);
    setError(null);
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!file || !preview) {
      setError("Önce fotoğraf ekle");
      return;
    }
    // Yeni mekanın internet fotoğrafı sayısını ajan bulacak; demoda örnek sayı kullanılır.
    const webRefs = target.type === "venue" ? 12 : venue.webRefs;
    const v = await inspect({ photo: file, lat: venue.lat, lng: venue.lng, webRefs }, shot);
    setVerdict(v);
    for (let i = 1; i <= 5; i++) {
      await sleep(550);
      setRevealed(i);
    }
    setSentId(onSubmit({ photo: preview, claim, verdict: v }));
  }

  function retry() {
    setFile(null);
    setPreview(null);
    setVerdict(null);
    setRevealed(0);
    setSentId(null);
  }

  return (
    <div className="pb-6">
      <header className="px-5 pb-4 pt-3">
        <button type="button" onClick={onBack} className="-ml-2 inline-flex h-8 items-center gap-2 rounded-lg px-2 text-[13px] text-soft transition-colors duration-150 hover:bg-raised hover:text-ink">
          <ArrowLeft size={16} strokeWidth={1.75} aria-hidden />
          {target.type === "venue" ? (sent ? "Mekan ekle" : "Konumu değiştir") : venue.name}
        </button>
        <h1 className="mt-2 text-2xl font-medium leading-8">{target.type === "venue" ? venue.name : task.title}</h1>
        <p className="text-sm leading-5 text-soft">
          <span className="font-medium text-tq-deep">{task.reward} MON</span> ve {task.points} hakimiyet puanı
        </p>
      </header>

      {!verdict ? (
        <form className="space-y-5 px-5" onSubmit={submit}>
          <div>
            <label className="relative block cursor-pointer overflow-hidden rounded-2xl border border-dashed border-tq bg-tq-wash transition-colors duration-150 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-tq hover:bg-[#c8eeec]">
              <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
              {preview ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element -- yerel blob: önizleme */}
                  <img src={preview} alt="Seçtiğin fotoğraf" className="block h-52 w-full object-cover" />
                  <span className="absolute bottom-3 right-3 rounded-lg bg-white px-3 py-2 text-[13px] font-medium">Değiştir</span>
                </>
              ) : (
                <span className="grid h-52 place-content-center justify-items-center gap-2 px-6 text-center">
                  <Camera size={24} strokeWidth={1.5} className="text-tq-deep" aria-hidden />
                  <span className="text-[15px] font-medium text-tq-deep">Fotoğrafı mekanda çek</span>
                  <span className="text-[13px] leading-5 text-soft">{hint(task)}</span>
                </span>
              )}
            </label>
            {error && <p role="alert" className="mt-2 text-[13px] text-bad">{error}</p>}
          </div>

          {task.target.type === "wifi" && (
            <>
              <Field label="Ağ adı">
                <input required className={inputClass} value={claim.ssid ?? ""} onChange={(e) => setClaim({ ...claim, ssid: e.target.value })} autoComplete="off" />
              </Field>
              <Field label="Şifre">
                <input required className={inputClass} value={claim.pass ?? ""} onChange={(e) => setClaim({ ...claim, pass: e.target.value })} autoComplete="off" />
              </Field>
            </>
          )}
          {task.target.type === "trait" && (
            <Field label={TRAIT_LABEL[task.target.key]}>
              <input required maxLength={40} className={inputClass} placeholder={task.target.key === "seats" ? "Örn. 24 kişilik" : "Kısaca yaz"} value={claim.text ?? ""} onChange={(e) => setClaim({ text: e.target.value })} />
            </Field>
          )}

          {isNewOutlet && (
            <Field label="Priz nerede?">
              <input required maxLength={60} className={inputClass} placeholder="Örn. pencere kenarı, duvarda" value={claim.text ?? ""} onChange={(e) => setClaim({ text: e.target.value })} />
            </Field>
          )}

          <fieldset className="rounded-xl bg-raised p-3">
            <legend className="sr-only">Demo senaryosu</legend>
            <p className="text-[13px] leading-5 text-soft">Demo: yapay zeka ajanı henüz bağlı değil, sonucu buradan seç</p>
            <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg bg-surface p-1">
              {(cases).map(([id, label]) => (
                <label key={id} className="cursor-pointer">
                  <input type="radio" name="shot" className="peer sr-only" checked={shot === id} onChange={() => setShot(id)} />
                  <span className="grid h-8 place-items-center rounded text-[13px] text-soft peer-checked:bg-tq-wash peer-checked:font-medium peer-checked:text-tq-deep peer-focus-visible:outline-2 peer-focus-visible:outline-tq">
                    {label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <Button type="submit" className="h-11 w-full">İncelemeye gönder</Button>
        </form>
      ) : (
        <div className="rise space-y-5 px-5">
          {/* eslint-disable-next-line @next/next/no-img-element -- yerel blob: önizleme */}
          <img src={preview!} alt="Gönderdiğin fotoğraf" className="block h-40 w-full rounded-2xl object-cover" />
          <div aria-live="polite">
            <ReviewTrail verdict={verdict} revealed={revealed} submission={sent} />
          </div>
          {sent?.stage === "peers" && (
            <Button kind="quiet" className="w-full" onClick={() => onDemoVote(sent.id)}>Demo: bir kişi onaylasın</Button>
          )}
          {sent?.stage === "approved" && (
            <div>
              {target.type === "venue" && <Button kind="quiet" className="mb-2 w-full" onClick={onDone}>Mekanı aç</Button>}
              <Button className="h-11 w-full" disabled>{sent.reward} MON çek</Button>
              <p className="mt-2 text-center text-xs text-soft">Monad kontratı bağlanınca açılacak</p>
            </div>
          )}
          {sent && sent.stage === "rejected" && (
            <Button className="w-full" onClick={retry}>Yeni fotoğraf çek</Button>
          )}
        </div>
      )}
    </div>
  );
}

function hint(task: Task) {
  if (task.target.type === "venue") return "Tabela ve giriş kapısı aynı karede olsun";
  if (task.target.type === "wifi") return "Menüdeki, fişteki ya da duvardaki şifre okunsun";
  if (task.target.type === "outlet") return "Priz ve çevresindeki masa aynı karede olsun";
  return "Salonun genelini göster";
}
