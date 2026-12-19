"use client";

import { type ReactNode, useEffect, useRef } from "react";

/** Ortada açılan büyük ekran. `onBack` verilirse Escape kapatmak yerine bir adım geri gider. */
export function Modal({ label, page, onClose, onBack, children }: { label: string; /** Değişince içerik baştan başlar */ page: string; onClose: () => void; onBack?: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        (onBack ?? onClose)();
      }}
      onClose={(e) => e.target === e.currentTarget && onClose()}
      // Fotoğraf gönderilirken yanlış tıklama emeği silmesin.
      onClick={(e) => !onBack && e.target === e.currentTarget && onClose()}
      className="m-auto h-[calc(100dvh-24px)] max-h-[860px] w-[calc(100vw-24px)] max-w-[1080px] overflow-hidden rounded-3xl bg-page p-0 text-ink backdrop:bg-[#062a2c]/55 md:h-[calc(100dvh-64px)] md:w-[calc(100vw-64px)]"
    >
      <div key={page} className="rise h-full overflow-y-auto [scrollbar-color:#a9c6c7_transparent] [scrollbar-width:thin]">{children}</div>
    </dialog>
  );
}
