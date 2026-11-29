"use client";

import { Lightbulb } from "lucide-react";
import { useEffect, useState } from "react";
import { PLACEHOLDER_SECONDS } from "@/lib/ads";
import type { Hint } from "@/lib/hints";
import { Modal } from "../modals/Modal";

export function HintBoard({
  labels,
  unlocked,
  busy,
  onUnlock,
}: {
  labels: string[];
  unlocked: Hint[];
  busy: boolean;
  onUnlock: () => void;
}) {
  const next = labels[unlocked.length];
  if (!next && unlocked.length === 0) return null;
  return (
    <div className="hint-board" role="group" aria-label="Podpowiedzi">
      {unlocked.map((hint) => (
        <p key={hint.label} className="hint-chip">
          {hint.label}: <span className="font-bold">{hint.value}</span>
        </p>
      ))}
      {next && (
        <button type="button" className="hint-chip hint-button" onClick={onUnlock} disabled={busy}>
          <Lightbulb aria-hidden="true" size={14} />
          <span>
            {busy ? "Wczytuję reklamę" : `Podpowiedź: ${next.toLowerCase()}`}
            <span className="hint-button-cost"> za reklamę</span>
          </span>
        </button>
      )}
    </div>
  );
}

export function AdPlaceholder({
  label,
  onReward,
  onClose,
}: {
  label: string;
  onReward: () => void;
  onClose: () => void;
}) {
  const [left, setLeft] = useState(PLACEHOLDER_SECONDS);
  useEffect(() => {
    const id = window.setInterval(() => setLeft((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <Modal open title="Reklama" onClose={onClose}>
      <div className="grid aspect-video place-items-center rounded-xl border border-dashed border-line bg-ground text-center text-text-soft">
        <p className="px-6">Tu wyświetli się reklama</p>
      </div>
      <p className="mt-4 text-text-soft" role="status">
        {left > 0
          ? `Podpowiedź „${label.toLowerCase()}” odblokuje się za ${left} s.`
          : "Gotowe, możesz odebrać podpowiedź."}
      </p>
      <button
        type="button"
        onClick={onReward}
        disabled={left > 0}
        className="mt-4 inline-flex h-12 w-full items-center justify-center rounded-full bg-accent px-6 font-display text-xl font-bold text-accent-ink transition-[filter] hover:brightness-110 disabled:opacity-50"
      >
        Odbierz podpowiedź
      </button>
    </Modal>
  );
}
