"use client";

import { ArrowLeft, Camera } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import type { Claim, Submission } from "@/lib/store";
import { type Task, TRAIT_LABEL, type Venue } from "@/lib/venues";
import { type DemoCase, type Verdict, inspect, inspectDemo, isLive } from "@/lib/verify";
import { useConnection } from "wagmi";
import { RewardPayout } from "./RewardPayout";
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
  onPaid,
  onDone,
}: {
  task: Task;
  venue: Venue;
  submissions: Submission[];
  onBack: () => void;
  onSubmit: (p: { photo: string; claim: Claim; verdict: Verdict; wallet?: `0x${string}` }) => number;
  onDemoVote: (id: number) => void;
  onPaid: (id: number, tx: `0x${string}`) => void;
  onDone: () => void;
}) {
  const { address } = useConnection();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [claim, setClaim] = useState<Claim>({});
  const [shot, setShot] = useState<DemoCase>("real");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [revealed, setRevealed] = useState(0);
  /** Sunucuda yapay zeka açık mı? null: henüz bilinmiyor */
  const [live, setLive] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [sentId, setSentId] = useState<number | null>(null);
  const sent = submissions.find((s) => s.id === sentId);

  useEffect(() => {
    isLive().then(setLive, (e: Error) => setError(e.message));
  }, []);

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
    setError(null);
    setBusy(true);
    let v: Verdict;
    try {
      v = live
        ? await inspect({
            photo: file, name: venue.name, street: venue.street, lat: venue.lat, lng: venue.lng, brief: task.brief,
            claim: Object.entries(claim).map(([k, x]) => `${k}: ${x}`).join(", "),
          })
        : // Yeni mekanın internet izi bilinmiyor; demoda örnek sayı kullanılır.
          inspectDemo(file, target.type === "venue" ? 12 : venue.webRefs, shot);
    } catch (e) {
      setError(e instanceof Error ? e.message : "İnceleme tamamlanamadı, tekrar dene");
      return;
    } finally {
      setBusy(false);
    }
    setVerdict(v);
    for (let i = 1; i <= 5; i++) {
      await sleep(550);
      setRevealed(i);
    }
    setSentId(onSubmit({ photo: preview, claim, verdict: v, wallet: address }));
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
                  <span className="text-[13px] leading-5 text-soft">{task.brief}</span>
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

          {live === false && <fieldset className="rounded-xl bg-raised p-3">
            <legend className="sr-only">Demo senaryosu</legend>
            <p className="text-[13px] leading-5 text-soft">Demo: sunucuda yapay zeka anahtarı yok, sonucu buradan seç</p>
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
          </fieldset>}

          <p className="text-center text-xs text-soft">
            {address ? <>Ödül bu cüzdana gidecek: <span className="font-mono">{address.slice(0, 6)}…{address.slice(-4)}</span></> : "Ödülü alabilmek için önce MetaMask’ı bağla"}
          </p>
          <Button type="submit" className="h-11 w-full" disabled={live === null || busy}>{busy ? "Yapay zeka inceliyor…" : "İncelemeye gönder"}</Button>
          {live && <p className="text-center text-xs text-soft">Konum izni vermezsen ödül için iki kişinin onayı gerekir</p>}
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
              <RewardPayout submission={sent} onPaid={(tx) => onPaid(sent.id, tx)} />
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
