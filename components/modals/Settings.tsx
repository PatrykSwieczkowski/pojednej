"use client";

import { useState } from "react";
import { applySettings, loadSettings, saveSettings, type Motion, type Settings, type Theme } from "@/lib/storage";
import { Modal } from "./Modal";
import { tr, useLocale } from "@/lib/i18n";

const THEMES: { value: Theme; label: string }[] = [
  { value: "dark", label: "Ciemny" },
  { value: "light", label: "Jasny" },
  { value: "system", label: "Jak w systemie" },
];

const MOTIONS: { value: Motion; label: string }[] = [
  { value: "system", label: "Jak w systemie" },
  { value: "reduced", label: "Ograniczone" },
  { value: "full", label: "Pełne" },
];

function Choice<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const locale = useLocale();
  return (
    <fieldset>
      <legend className="mb-2 font-display text-xl font-bold">{legend}</legend>
      <div className="grid grid-cols-3 gap-1 rounded-full border border-line p-1">
        {options.map((option) => (
          <label
            key={option.value}
            className="relative grid h-11 cursor-pointer place-items-center rounded-full px-2 text-center text-sm leading-tight transition-colors has-checked:bg-accent has-checked:font-bold has-checked:text-accent-ink has-focus-visible:outline-3 has-focus-visible:outline-(--focus,var(--accent))"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {tr(option.label, locale)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const locale = useLocale();
  const [settings, setSettings] = useState<Settings>(() => loadSettings());

  const update = (next: Settings) => {
    setSettings(next);
    saveSettings(next);
    applySettings(next);
  };

  return (
    <Modal open={open} title={tr("Ustawienia", locale)} onClose={onClose}>
      <div className="space-y-6">
        <Choice
          legend={tr("Motyw", locale)}
          name="theme"
          options={THEMES}
          value={settings.theme}
          onChange={(theme) => update({ ...settings, theme })}
        />
        <Choice
          legend={tr("Animacje", locale)}
          name="motion"
          options={MOTIONS}
          value={settings.motion}
          onChange={(motion) => update({ ...settings, motion })}
        />
        <p className="text-sm text-text-soft">{tr("Ustawienia zapisujemy tylko w tej przeglądarce.", locale)}</p>
      </div>
    </Modal>
  );
}
