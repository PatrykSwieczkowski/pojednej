"use client";

import { useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { createIndex, formatTitle, normalize, search, type TitleEntry } from "@/lib/search";
import { ForwardIcon } from "../icons";
import { tr, useLocale } from "@/lib/i18n";

export function GuessInput({
  titles,
  placeholder,
  disabled,
  excluded,
  shakeKey,
  onGuess,
  onSkip,
  skipLabel = "Pomiń kadr",
}: {
  titles: TitleEntry[] | undefined;
  placeholder: string;
  disabled: boolean;
  excluded: Set<string>;
  shakeKey: number;
  onGuess: (entry: TitleEntry) => void;
  onSkip?: () => void;
  skipLabel?: string;
}) {
  const locale = useLocale();
  const index = useMemo(() => createIndex(titles ?? []), [titles]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<TitleEntry | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [hint, setHint] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const hintId = useId();

  const results = useMemo(
    () => (selected ? [] : search(index, query, 8).filter((entry) => !excluded.has(entry.id))),
    [index, query, selected, excluded],
  );
  const showList = open && results.length > 0;

  const choose = (entry: TitleEntry) => {
    setSelected(entry);
    setQuery(formatTitle(entry, locale));
    setOpen(false);
    setHint("");
    inputRef.current?.focus();
  };

  const reset = () => {
    setQuery("");
    setSelected(null);
    setActive(0);
    setOpen(false);
  };

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (disabled) return;
    let entry = selected;
    if (!entry) {
      const exact = results.filter(
        (result) =>
          normalize(result.title) === normalize(query) ||
          (result.originalTitle && normalize(result.originalTitle) === normalize(query)) ||
          (result.englishTitle && normalize(result.englishTitle) === normalize(query)),
      );
      if (exact.length === 1) entry = exact[0];
    }
    if (!entry) {
      setHint(
        query.trim()
          ? tr("Wybierz tytuł z listy podpowiedzi.", locale)
          : onSkip
            ? tr("Wpisz tytuł albo pomiń kadr.", locale)
            : tr("Wpisz tytuł filmu.", locale),
      );
      setOpen(true);
      return;
    }
    if (excluded.has(entry.id)) {
      setHint(tr("Ten tytuł już padł. Spróbuj innego.", locale));
      return;
    }
    onGuess(entry);
    reset();
    setHint("");
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((value) => (results.length ? (value + 1) % results.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActive((value) => (results.length ? (value - 1 + results.length) % results.length : 0));
    } else if (event.key === "Enter" && showList) {
      event.preventDefault();
      choose(results[Math.min(active, results.length - 1)]);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <form onSubmit={submit} className="relative" autoComplete="off">
      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label={tr("Podpowiedzi tytułów", locale)}
          className="absolute inset-x-0 bottom-full mb-2 max-h-[min(50dvh,22rem)] overflow-y-auto rounded-xl border border-line bg-raised p-1.5 shadow-(--shadow)"
        >
          {results.map((entry, position) => {
            const alternate = entry.originalTitle && entry.originalTitle !== entry.title ? entry.originalTitle : null;
            const primary = locale === "en" ? (entry.englishTitle ?? entry.title) : entry.title;
            const secondary = locale === "en" ? null : alternate;
            return (
              <li
                key={entry.id}
                id={`${listId}-${position}`}
                role="option"
                aria-selected={position === active}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(entry)}
                onMouseEnter={() => setActive(position)}
                className={`cursor-pointer rounded-lg px-3 py-2 ${
                  position === active ? "bg-accent text-accent-ink" : "text-text"
                }`}
              >
                <span className="block font-bold">
                  {primary} <span className="tabular font-normal opacity-80">({entry.year})</span>
                </span>
                {(secondary || entry.platform) && (
                  <span className={`block text-sm ${position === active ? "opacity-80" : "text-text-soft"}`}>
                    {[secondary, entry.platform].filter(Boolean).join(", ")}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <div key={shakeKey} className={`flex gap-2 ${shakeKey > 0 ? "animate-shake" : ""}`}>
        <label className="sr-only" htmlFor={`${listId}-input`}>
          {placeholder}
        </label>
        <input
          ref={inputRef}
          id={`${listId}-input`}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList ? `${listId}-${active}` : undefined}
          aria-describedby={hint ? hintId : undefined}
          value={query}
          disabled={disabled}
          placeholder={titles ? placeholder : tr("Wczytuję tytuły", locale)}
          enterKeyHint="go"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          onChange={(event) => {
            setQuery(event.target.value);
            setSelected(null);
            setActive(0);
            setOpen(true);
            setHint("");
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          className="h-12 min-w-0 flex-1 rounded-full border-2 border-line bg-ground px-5 text-[1.0625rem] text-text placeholder:text-text-soft focus:border-accent focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={disabled}
          className="h-12 shrink-0 rounded-full bg-accent px-5 font-display text-xl font-bold text-accent-ink transition-[filter] hover:brightness-110 disabled:opacity-60"
        >
          {tr("Zgadnij", locale)}
        </button>
        {onSkip && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              reset();
              setHint("");
              onSkip();
            }}
            aria-label={skipLabel}
            title={skipLabel}
            className="grid h-12 shrink-0 place-items-center gap-1 rounded-full border-2 border-line px-3.5 font-display text-lg font-bold text-text-soft transition-colors hover:border-text-soft hover:text-text disabled:opacity-60 sm:flex sm:px-4"
          >
            <span className="hidden sm:inline">{tr("Pomiń", locale)}</span>
            <ForwardIcon size={20} className="sm:hidden" />
          </button>
        )}
      </div>
      <p id={hintId} role="status" className="min-h-0 pt-1.5 pl-5 text-sm text-text-soft empty:hidden">
        {hint}
      </p>
    </form>
  );
}
