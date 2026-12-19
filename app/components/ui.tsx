"use client";

import { BadgeCheck, CircleDashed, Hand, Users, X } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { CATEGORIES, type Category } from "@/lib/categories";
import type { Proof } from "@/lib/venues";

export function Button({ kind = "primary", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: "primary" | "quiet" }) {
  const look =
    kind === "primary"
      ? "bg-tq text-white hover:bg-tq-deep disabled:bg-raised disabled:text-faint"
      : "border border-line bg-surface text-ink hover:bg-raised disabled:text-faint";
  return (
    <button
      type="button"
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition-[background-color,transform] duration-150 active:scale-[0.98] disabled:active:scale-100 ${look} ${className}`}
      {...props}
    />
  );
}

export const inputClass =
  "h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink outline-none placeholder:text-faint focus:border-tq";

/** Bilginin neye dayandığını söyler: uygulamanın asıl sözü bu. */
export function ProofNote({ proof }: { proof: Proof }) {
  const [Icon, text, tone] =
    proof === "ai"
      ? ([BadgeCheck, "Yapay zeka doğruladı", "text-tq"] as const)
      : proof === "peers"
        ? ([Users, "2 kişi doğruladı", "text-tq"] as const)
        : proof === "manual"
          ? ([Hand, "Elle onaylandı", "text-soft"] as const)
          : ([CircleDashed, "Kanıt bekliyor", "text-faint"] as const);
  return (
    <span className={`inline-flex items-center gap-1 text-xs ${tone}`}>
      <Icon size={14} strokeWidth={1.75} aria-hidden />
      {text}
    </span>
  );
}

export function CategoryIcon({ category, size = 18 }: { category: Category; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {CATEGORIES[category].paths.map((d) => <path key={d} d={d} />)}
    </svg>
  );
}

export function PanelHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="px-5 pb-5 pt-6 md:px-8 md:pt-8">
      <h1 className="text-[32px] font-medium leading-10">{title}</h1>
      {children && <p className="mt-1 max-w-[640px] text-[15px] leading-6 text-soft">{children}</p>}
    </header>
  );
}

export function CloseButton({ label, onClick, className = "" }: { label: string; onClick: () => void; className?: string }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={`grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-surface text-soft transition-colors duration-150 hover:bg-raised hover:text-ink ${className}`}>
      <X size={20} strokeWidth={1.75} aria-hidden />
    </button>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl bg-raised px-4 py-6 text-center text-sm text-soft">{children}</p>;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="block text-[13px] text-soft">{label}</span>
      {children}
    </label>
  );
}
