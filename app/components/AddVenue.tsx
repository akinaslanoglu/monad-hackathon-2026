"use client";

import { ArrowLeft, LocateFixed, MapPin, Plus, X } from "lucide-react";
import { useState } from "react";
import { CATEGORIES, type Category } from "@/lib/categories";
import { MAX_OUTLETS, TRAIT_LABEL, type VenueDraft } from "@/lib/venues";
import type { LatLng } from "./CityMap";
import { Button, CategoryIcon, Field, PanelHeader, inputClass } from "./ui";

export type VenueForm = {
  name: string; category: Category; street: string; about: string;
  open: string; close: string;
  seats: string; noise: string; laptop: string;
  outlets: string[];
};

export const EMPTY_FORM: VenueForm = { name: "", category: "cafe", street: "", about: "", open: "", close: "", seats: "", noise: "", laptop: "", outlets: [] };

const CHOICES = {
  noise: ["Sakin", "Orta", "Gürültülü"],
  laptop: ["Serbest", "Yoğun saatte yasak", "Yasak"],
};

/** Formu mekanın sakladığı biçime çevirir. */
export function toDraft(f: VenueForm, at: LatLng): VenueDraft {
  const time = (t: string) => t.replace(":", ".");
  return {
    ...at, name: f.name.trim(), category: f.category, street: f.street.trim(), about: f.about.trim(),
    hours: f.open && f.close ? `${time(f.open)} – ${time(f.close)}` : "",
    traits: { noise: f.noise, laptop: f.laptop, seats: f.seats ? `${f.seats} kişilik` : "" },
    outlets: f.outlets.map((o) => o.trim()).filter(Boolean),
  };
}

const STEPS = ["Konum ve ad", "Ayrıntılar", "Fotoğraf"];

export function AddVenue({
  form,
  draft,
  onForm,
  onLocate,
  onNext,
}: {
  form: VenueForm;
  draft: LatLng | null;
  onForm: (f: VenueForm) => void;
  onLocate: () => void;
  onNext: () => void;
}) {
  const [step, setStep] = useState(0);
  const set = (part: Partial<VenueForm>) => onForm({ ...form, ...part });
  const halfHours = !!form.open !== !!form.close;

  return (
    <>
      <PanelHeader title="Mekan ekle" />
      <ol className="mx-5 mb-6 grid md:mx-8 grid-cols-3 gap-2">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === step ? "step" : undefined} className={`border-t-2 pt-2 text-[13px] leading-5 ${i <= step ? "border-tq text-tq-deep" : "border-line text-soft"} ${i === step ? "font-medium" : ""}`}>
            {label}
          </li>
        ))}
      </ol>

      {step === 0 ? (
        <form
          className="space-y-5 px-5 pb-8 md:px-8"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft) setStep(1);
          }}
        >
          <div className={`rounded-2xl p-4 ${draft ? "bg-tq-deep text-white" : "border border-dashed border-tq bg-tq-wash"}`}>
            <p className={`flex items-center gap-2 text-[15px] font-medium leading-6 ${draft ? "" : "text-tq-deep"}`} aria-live="polite">
              <MapPin size={18} strokeWidth={1.75} aria-hidden />
              {draft ? "Konum seçildi" : "Haritada mekana tıkla"}
            </p>
            <p className={`mt-1 text-[13px] leading-5 tabular-nums ${draft ? "text-white/85" : "text-soft"}`}>
              {draft ? `${draft.lat.toFixed(5)}, ${draft.lng.toFixed(5)} · iğneyi sürükleyerek düzelt` : "Oradaysan konumunu da kullanabilirsin"}
            </p>
            <Button kind="quiet" className="mt-3 w-full text-ink" onClick={onLocate}>
              <LocateFixed size={16} strokeWidth={1.75} aria-hidden />
              Konumumu kullan
            </Button>
          </div>

          <Field label="Mekanın adı">
            <input required maxLength={40} className={inputClass} value={form.name} onChange={(e) => set({ name: e.target.value })} autoComplete="off" />
          </Field>
          <fieldset>
            <legend className="mb-1 text-[13px] text-soft">Türü, haritadaki simgesi olur</legend>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(CATEGORIES) as Category[]).map((c) => (
                <label key={c} className="cursor-pointer">
                  <input type="radio" name="category" className="peer sr-only" checked={form.category === c} onChange={() => set({ category: c })} />
                  <span className="grid h-20 place-content-center justify-items-center gap-1 rounded-xl border border-line bg-surface text-xs text-soft transition-colors duration-150 hover:bg-raised peer-checked:border-tq peer-checked:bg-tq peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-tq">
                    <CategoryIcon category={c} size={24} />
                    {CATEGORIES[c].label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <Field label="Adres (isteğe bağlı)">
            <input maxLength={60} className={inputClass} placeholder="Cadde, numara, kat" value={form.street} onChange={(e) => set({ street: e.target.value })} autoComplete="off" />
          </Field>

          <Button type="submit" className="h-11 w-full" disabled={!draft || !form.name.trim()}>Devam et</Button>
        </form>
      ) : (
        <form
          className="space-y-5 px-5 pb-8 md:px-8"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft) onNext();
          }}
        >
          <p className="text-[13px] leading-5 text-soft">Hepsi isteğe bağlı. Yazdıkların mekanda “Kanıt bekliyor” olarak görünür, fotoğrafını çeken ödülünü alır.</p>

          <Field label="Kısa tanıtım">
            <textarea maxLength={160} rows={2} className={`${inputClass} h-auto py-2 leading-5`} placeholder="Örn. ikinci katta sessiz çalışma salonu var" value={form.about} onChange={(e) => set({ about: e.target.value })} />
          </Field>

          <fieldset>
            <legend className="mb-1 text-[13px] text-soft">Çalışma saatleri</legend>
            <div className="grid grid-cols-2 gap-2">
              <input type="time" aria-label="Açılış" required={halfHours} className={`${inputClass} tabular-nums`} value={form.open} onChange={(e) => set({ open: e.target.value })} />
              <input type="time" aria-label="Kapanış" required={halfHours} className={`${inputClass} tabular-nums`} value={form.close} onChange={(e) => set({ close: e.target.value })} />
            </div>
          </fieldset>

          <Field label="Kaç kişilik?">
            <input type="number" min={1} max={2000} className={`${inputClass} tabular-nums`} value={form.seats} onChange={(e) => set({ seats: e.target.value })} />
          </Field>

          {(["noise", "laptop"] as const).map((key) => (
            <fieldset key={key}>
              <legend className="mb-1 text-[13px] text-soft">{TRAIT_LABEL[key]}</legend>
              <div className="flex flex-wrap gap-2">
                {["", ...CHOICES[key]].map((value) => (
                  <label key={value} className="cursor-pointer">
                    <input type="radio" name={key} className="peer sr-only" checked={form[key] === value} onChange={() => set({ [key]: value })} />
                    <span className="grid h-9 place-items-center rounded-lg border border-line bg-surface px-3 text-[13px] text-soft transition-colors duration-150 hover:bg-raised peer-checked:border-tq peer-checked:bg-tq-wash peer-checked:font-medium peer-checked:text-tq-deep peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-tq">
                      {value || "Bilmiyorum"}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}

          <fieldset>
            <legend className="mb-1 text-[13px] text-soft">Prizler nerede?</legend>
            <ul className="space-y-2">
              {form.outlets.map((spot, i) => (
                <li key={i} className="flex gap-2">
                  <input
                    aria-label={`${i + 1}. prizin yeri`}
                    maxLength={60}
                    className={inputClass}
                    placeholder="Örn. pencere kenarı, duvarda"
                    value={spot}
                    onChange={(e) => set({ outlets: form.outlets.map((o, n) => (n === i ? e.target.value : o)) })}
                  />
                  <button type="button" aria-label={`${i + 1}. prizi sil`} onClick={() => set({ outlets: form.outlets.filter((_, n) => n !== i) })} className="grid size-10 shrink-0 place-items-center rounded-lg text-soft transition-colors duration-150 hover:bg-raised">
                    <X size={16} strokeWidth={1.75} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
            {form.outlets.length < MAX_OUTLETS && (
              <Button kind="quiet" className={`w-full ${form.outlets.length ? "mt-2" : ""}`} onClick={() => set({ outlets: [...form.outlets, ""] })}>
                <Plus size={16} strokeWidth={1.75} aria-hidden />
                Priz ekle
              </Button>
            )}
          </fieldset>

          <div className="grid grid-cols-[auto_1fr] gap-2">
            <Button kind="quiet" className="h-11" onClick={() => setStep(0)}>
              <ArrowLeft size={16} strokeWidth={1.75} aria-hidden />
              Geri
            </Button>
            <Button type="submit" className="h-11">Fotoğrafa geç</Button>
          </div>
        </form>
      )}
    </>
  );
}
