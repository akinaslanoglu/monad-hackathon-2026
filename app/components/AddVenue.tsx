"use client";

import { LocateFixed, MapPin } from "lucide-react";
import type { LatLng } from "./CityMap";
import { Button, Field, PanelHeader, inputClass } from "./ui";

export type VenueForm = { name: string; kind: string; street: string };

const KINDS = ["Kafe", "Kahveci", "Fırın kafe", "Kütüphane", "Ortak çalışma alanı", "Restoran"];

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
  return (
    <>
      <PanelHeader title="Mekan ekle">Konumu haritada işaretle, yapay zeka fotoğrafını o noktaya göre inceler</PanelHeader>
      <form
        className="space-y-5 px-5 pb-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (draft) onNext();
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
          <input required maxLength={40} className={inputClass} value={form.name} onChange={(e) => onForm({ ...form, name: e.target.value })} autoComplete="off" />
        </Field>
        <Field label="Türü">
          <select className={inputClass} value={form.kind} onChange={(e) => onForm({ ...form, kind: e.target.value })}>
            {KINDS.map((k) => <option key={k}>{k}</option>)}
          </select>
        </Field>
        <Field label="Sokak (isteğe bağlı)">
          <input maxLength={60} className={inputClass} value={form.street} onChange={(e) => onForm({ ...form, street: e.target.value })} autoComplete="off" />
        </Field>

        <Button type="submit" className="h-11 w-full" disabled={!draft || !form.name.trim()}>Fotoğrafa geç</Button>
      </form>
    </>
  );
}
