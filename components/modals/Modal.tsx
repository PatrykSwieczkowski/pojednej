"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { CloseIcon } from "../icons";
import { tr, useLocale } from "@/lib/i18n";

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const locale = useLocale();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-auto w-[min(100%-2rem,34rem)] max-h-[min(88dvh,46rem)] overflow-y-auto rounded-2xl border border-line bg-raised p-0 text-text shadow-(--shadow)"
    >
      <div className="sticky top-0 flex items-center justify-between gap-4 bg-raised px-6 pt-5 pb-3">
        <h2 id={titleId} className="font-display text-[2rem] leading-none font-extrabold tracking-[-0.01em]">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="grid size-11 place-items-center rounded-full text-text-soft transition-colors hover:bg-ground hover:text-text"
          aria-label={tr("Zamknij", locale)}
        >
          <CloseIcon />
        </button>
      </div>
      <div className="px-6 pb-6">{children}</div>
    </dialog>
  );
}
