"use client";

import { useState } from "react";
import { encodePacked, formatEther, keccak256, parseEther } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { useConnection } from "wagmi";
import { POV_ADDRESS, activeChain } from "@/lib/config";
import { type Bounty, type Pin, type Venue, useNow, useSubmissions, useTx } from "@/lib/hooks";
import { TAGS, ago, e6, parseVenueQr, short, tagEmojis } from "@/lib/vibe";
import type { LatLng } from "./VibeMap";

function TxStatus({ status }: { status: string | null }) {
  return status ? <p className="mt-2 text-xs text-violet-300">{status}</p> : null;
}

// ─────────────────────────── Oluşturma ───────────────────────────

export function CreatePanel({ draft, venues }: { draft: LatLng | null; venues: readonly Venue[] }) {
  const [mode, setMode] = useState<"pin" | "bounty">("pin");
  return (
    <div className="card">
      <div className="mb-3 flex gap-2">
        <button className={mode === "pin" ? "tab-on" : "tab"} onClick={() => setMode("pin")}>
          📍 Vibe pin
        </button>
        <button className={mode === "bounty" ? "tab-on" : "tab"} onClick={() => setMode("bounty")}>
          💰 Bounty
        </button>
      </div>
      {!draft ? (
        <p className="text-sm text-zinc-400">Önce haritada bir noktaya tıkla veya “Konumum”u kullan.</p>
      ) : mode === "pin" ? (
        <CreatePin draft={draft} />
      ) : (
        <CreateBounty draft={draft} venues={venues} />
      )}
    </div>
  );
}

function CreatePin({ draft }: { draft: LatLng }) {
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [tags, setTags] = useState(0);
  const tx = useTx();

  return (
    <form
      className="space-y-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await tx.send({ functionName: "createPin", args: [0, e6(draft.lat), e6(draft.lng), tags, name, note] }, "Pin bırakıldı ✅")) {
          setNote("");
          setTags(0);
        }
      }}
    >
      <input className="input" placeholder="Mekân adı" value={name} onChange={(e) => setName(e.target.value)} required />
      <div className="flex flex-wrap gap-1">
        {TAGS.map((t) => (
          <button
            type="button"
            key={t.bit}
            className={tags & t.bit ? "chip-on" : "chip"}
            onClick={() => setTags(tags ^ t.bit)}
          >
            {t.emoji} {t.label}
          </button>
        ))}
      </div>
      <input className="input" placeholder="Kısa not (ör. arka masada priz boş)" value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="btn-primary w-full" disabled={tx.busy}>
        Pin bırak
      </button>
      <TxStatus status={tx.status} />
    </form>
  );
}

function CreateBounty({ draft, venues }: { draft: LatLng; venues: readonly Venue[] }) {
  const [desc, setDesc] = useState("");
  const [reward, setReward] = useState("0.05");
  const [solvers, setSolvers] = useState(2);
  const [upfront, setUpfront] = useState(30);
  const [venueId, setVenueId] = useState(0);
  const [hours, setHours] = useState(1);
  const tx = useTx();

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        tx.send(
          {
            functionName: "createBounty",
            args: [venueId, e6(draft.lat), e6(draft.lng), desc, solvers, upfront * 100, BigInt(hours * 3600)],
            value: parseEther(reward),
          },
          "Bounty açıldı, ödül kilitlendi ✅",
        );
      }}
    >
      <input className="input" placeholder="Görev (ör. Salonda boş priz var mı? Foto at)" value={desc} onChange={(e) => setDesc(e.target.value)} required />
      <label className="field">
        Ödül (MON)
        <input className="input" value={reward} onChange={(e) => setReward(e.target.value)} inputMode="decimal" />
      </label>
      <label className="field">
        Kaç kişi onaylasın (ödül bölünür)
        <input className="input" type="number" min={1} max={10} value={solvers} onChange={(e) => setSolvers(+e.target.value)} />
      </label>
      <label className="field">
        Peşin ödeme %
        <input className="input" type="number" min={0} max={100} value={upfront} onChange={(e) => setUpfront(+e.target.value)} />
      </label>
      <label className="field">
        Süre (saat)
        <input className="input" type="number" min={1} max={48} value={hours} onChange={(e) => setHours(+e.target.value)} />
      </label>
      <label className="field">
        QR check-in zorunlu mekân
        <select className="input" value={venueId} onChange={(e) => setVenueId(+e.target.value)}>
          <option value={0}>Yok</option>
          {venues.map((v, i) => (i === 0 ? null : <option key={i} value={i}>#{i} {v.name}</option>))}
        </select>
      </label>
      <button className="btn-primary w-full" disabled={tx.busy}>
        Bounty aç ve ödülü kilitle
      </button>
      <TxStatus status={tx.status} />
    </form>
  );
}

// ─────────────────────────── Pin detayı ───────────────────────────

export function PinPanel({ id, pin }: { id: number; pin: Pin }) {
  const { address } = useConnection();
  const tx = useTx();
  return (
    <div className="card space-y-2">
      <div className="text-2xl">{tagEmojis(pin.tags)}</div>
      <h3 className="font-semibold">{pin.venueName}</h3>
      {pin.note && <p className="text-sm">{pin.note}</p>}
      <p className="text-xs text-zinc-400">
        {short(pin.author)} · {ago(pin.createdAt)} · {pin.confirmations} onay · {formatEther(pin.tipTotal)} MON bahşiş
      </p>
      <div className="flex gap-2">
        <button
          className="btn-primary flex-1"
          disabled={tx.busy}
          onClick={() => tx.send({ functionName: "tip", args: [BigInt(id)], value: parseEther("0.01") }, "Bahşiş gönderildi ✅")}
        >
          💸 0.01 MON bahşiş
        </button>
        <button
          className="btn-ghost flex-1"
          disabled={tx.busy || pin.author === address}
          onClick={() => tx.send({ functionName: "confirmPin", args: [BigInt(id)] }, "Onaylandı ✅")}
        >
          👍 Hâlâ doğru
        </button>
      </div>
      <TxStatus status={tx.status} />
    </div>
  );
}

// ─────────────────────────── Bounty detayı ───────────────────────────

const STATUS = ["⏳ Bekliyor", "✅ Onaylandı", "❌ Reddedildi"];

export function BountyPanel({ id, bounty, challengeWindow }: { id: number; bounty: Bounty; challengeWindow: number }) {
  const { address } = useConnection();
  const submissions = useSubmissions(id);
  const tx = useTx();
  const [proof, setProof] = useState("");
  const [qr, setQr] = useState("");

  const now = useNow(2000);
  const isCreator = address?.toLowerCase() === bounty.creator.toLowerCase();
  const open = now < Number(bounty.expiresAt) && bounty.submissionCount < bounty.maxSolvers;
  const share = bounty.reward / BigInt(bounty.maxSolvers);
  const alreadySubmitted = submissions.some((s) => s.solver.toLowerCase() === address?.toLowerCase());

  async function submit() {
    let sig: `0x${string}` = "0x";
    if (bounty.venueId !== 0) {
      const parsed = parseVenueQr(qr);
      if (!parsed || parsed.venueId !== bounty.venueId) {
        alert("Bu bounty için mekân QR'ını okutmalısın (pov-venue:<id>:<key>).");
        return;
      }
      // QR anahtarı, check-in mesajını bu cüzdan adına imzalar; kontrat imzalayanı mekân adresiyle karşılaştırır.
      const hash = keccak256(
        encodePacked(["address", "uint256", "uint256", "address"], [POV_ADDRESS, BigInt(activeChain.id), BigInt(id), address!]),
      );
      sig = await privateKeyToAccount(parsed.key).signMessage({ message: { raw: hash } });
    }
    await tx.send({ functionName: "submitProof", args: [BigInt(id), proof, sig] }, "Kanıt gönderildi, peşin ödeme alındı ✅");
  }

  return (
    <div className="card space-y-2">
      <div className="text-2xl">💰</div>
      <h3 className="font-semibold">{bounty.description}</h3>
      <p className="text-xs text-zinc-400">
        {formatEther(bounty.reward)} MON · {bounty.submissionCount}/{bounty.maxSolvers} kişi · kişi başı {formatEther(share)} MON ·
        %{bounty.upfrontBps / 100} peşin · {open ? "açık" : "kapalı"}
        {bounty.venueId !== 0 && " · 🏠 QR check-in gerekli"}
      </p>

      {submissions.length > 0 && (
        <ul className="space-y-1">
          {submissions.map((s, i) => {
            const windowOver = now >= Number(s.submittedAt) + challengeWindow;
            return (
              <li key={i} className="rounded-lg bg-white/5 p-2 text-xs">
                <div>
                  {STATUS[s.status]} · {short(s.solver)} · {ago(s.submittedAt)}
                </div>
                <div className="break-all text-zinc-300">{s.proofURI}</div>
                {s.status === 0 && (
                  <div className="mt-1 flex gap-1">
                    {isCreator && (
                      <button className="chip-on" disabled={tx.busy} onClick={() => tx.send({ functionName: "approve", args: [BigInt(id), BigInt(i)] })}>
                        Onayla
                      </button>
                    )}
                    {isCreator && !windowOver && (
                      <button className="chip" disabled={tx.busy} onClick={() => tx.send({ functionName: "reject", args: [BigInt(id), BigInt(i)] })}>
                        Reddet
                      </button>
                    )}
                    {windowOver && (
                      <button className="chip" disabled={tx.busy} onClick={() => tx.send({ functionName: "claim", args: [BigInt(id), BigInt(i)] })}>
                        Süre doldu: kalan ödemeyi serbest bırak
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {open && !isCreator && !alreadySubmitted && (
        <div className="space-y-2">
          <input className="input" placeholder="Kanıt: fotoğraf linki veya açıklama" value={proof} onChange={(e) => setProof(e.target.value)} />
          {bounty.venueId !== 0 && (
            <input className="input" placeholder="Mekân QR içeriği (pov-venue:…)" value={qr} onChange={(e) => setQr(e.target.value)} />
          )}
          <button className="btn-primary w-full" disabled={tx.busy || !proof} onClick={submit}>
            Kanıt gönder
          </button>
        </div>
      )}

      {isCreator && now >= Number(bounty.expiresAt) && !bounty.refunded && (
        <button className="btn-ghost w-full" disabled={tx.busy} onClick={() => tx.send({ functionName: "refundUnused", args: [BigInt(id)] })}>
          Kullanılmayan ödülü geri al
        </button>
      )}
      <TxStatus status={tx.status} />
    </div>
  );
}

// ─────────────────────────── Liderlik tablosu ───────────────────────────

export function Leaderboard({ pins }: { pins: readonly Pin[] }) {
  const totals = new Map<string, bigint>();
  for (const p of pins) totals.set(p.author, (totals.get(p.author) ?? 0n) + p.tipTotal);
  const top = [...totals.entries()].filter(([, v]) => v > 0n).sort((a, b) => (b[1] > a[1] ? 1 : -1)).slice(0, 5);
  if (top.length === 0) return null;
  return (
    <div className="card">
      <h3 className="mb-2 text-sm font-semibold">🏆 En çok bahşiş alanlar</h3>
      <ol className="space-y-1 text-xs">
        {top.map(([a, v], i) => (
          <li key={a} className="flex justify-between">
            <span>
              {i + 1}. {short(a)}
            </span>
            <span>{formatEther(v)} MON</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
