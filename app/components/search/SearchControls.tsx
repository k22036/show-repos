import { useEffect, useId, useRef, useState } from "react";

import { DEFAULT_CATALOG_QUERY } from "@/libs/catalog/defaults";
import type { CatalogQuery, Repository } from "@/libs/catalog/types";

interface SearchControlsProps {
  items: readonly Repository[];
  query: CatalogQuery;
  onChange: (nextQuery: CatalogQuery) => void;
}

const fieldClassName =
  "min-h-12 w-full rounded-lg border border-muted bg-canvas px-2 text-sm text-ink";
const slashShortcutStorageKey = "show-repos:slash-shortcut-enabled";

function isComposing(event: KeyboardEvent) {
  // Some browsers report 229 when the key ends an IME composition.
  return event.isComposing || event.keyCode === 229;
}

function isEditableTarget(target: EventTarget) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.matches(
        'input, textarea, select, [role="textbox"], [role="combobox"]',
      ))
  );
}

export function SearchControls({
  items,
  query,
  onChange,
}: SearchControlsProps) {
  const searchId = useId();
  const searchInput = useRef<HTMLInputElement>(null);
  const [slashShortcutEnabled, setSlashShortcutEnabled] = useState<
    boolean | null
  >(null);
  const languages = new Set<string>();
  for (const { language } of items) {
    if (language) languages.add(language);
  }
  if (query.language) languages.add(query.language);
  const languageOptions = [...languages].toSorted((a, b) =>
    a.localeCompare(b, "en"),
  );

  useEffect(() => {
    try {
      setSlashShortcutEnabled(
        window.localStorage.getItem(slashShortcutStorageKey) !== "false",
      );
    } catch {
      setSlashShortcutEnabled(true);
    }
  }, []);

  useEffect(() => {
    if (!slashShortcutEnabled) return undefined;

    function focusSearch(event: KeyboardEvent) {
      if (
        event.key !== "/" ||
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        isComposing(event) ||
        event.composedPath().some(isEditableTarget)
      ) {
        return;
      }

      event.preventDefault();
      searchInput.current?.focus();
    }

    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, [slashShortcutEnabled]);

  return (
    <div
      role="search"
      aria-label="Repositories"
      className="grid grid-cols-2 items-end gap-3 rounded-xl border border-line bg-highlight/30 p-3 text-sm font-medium min-[600px]:grid-cols-4 min-[600px]:p-4 min-[900px]:grid-cols-[minmax(0,1fr)_9rem_9rem_10rem_auto]"
    >
      <div className="col-span-full grid min-w-0 gap-1 min-[900px]:col-span-1">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <label htmlFor={searchId}>Search repositories</label>
          <label className="flex min-h-6 items-center gap-2 font-normal text-muted">
            <input
              className="accent-accent"
              type="checkbox"
              checked={slashShortcutEnabled ?? true}
              onChange={(event) => {
                const enabled = event.currentTarget.checked;
                setSlashShortcutEnabled(enabled);
                try {
                  window.localStorage.setItem(
                    slashShortcutStorageKey,
                    String(enabled),
                  );
                } catch {
                  // The setting still applies for this visit.
                }
              }}
            />
            Enable / shortcut
          </label>
        </div>
        <input
          ref={searchInput}
          id={searchId}
          className={`${fieldClassName} placeholder:text-muted`}
          type="search"
          placeholder="Name or description"
          aria-keyshortcuts={slashShortcutEnabled ? "/ Escape" : "Escape"}
          value={query.q}
          onChange={(event) =>
            onChange({ ...query, q: event.currentTarget.value })
          }
          onKeyDown={(event) => {
            if (
              event.key === "Escape" &&
              !event.defaultPrevented &&
              !isComposing(event.nativeEvent) &&
              query.q !== DEFAULT_CATALOG_QUERY.q
            ) {
              event.preventDefault();
              event.stopPropagation();
              onChange({ ...query, q: DEFAULT_CATALOG_QUERY.q });
            }
          }}
        />
      </div>
      <label className="grid min-w-0 gap-1">
        Language
        <select
          className={fieldClassName}
          value={query.language}
          onChange={(event) =>
            onChange({ ...query, language: event.currentTarget.value })
          }
        >
          <option value="">All languages</option>
          {languageOptions.map((language) => (
            <option key={language} value={language}>
              {language}
            </option>
          ))}
        </select>
      </label>
      <label className="grid min-w-0 gap-1">
        Forks
        <select
          className={fieldClassName}
          value={query.fork}
          onChange={(event) => {
            const fork = event.currentTarget.value;
            if (fork === "all" || fork === "exclude" || fork === "only") {
              onChange({ ...query, fork });
            }
          }}
        >
          <option value="all">Include forks</option>
          <option value="exclude">Exclude forks</option>
          <option value="only">Only forks</option>
        </select>
      </label>
      <label className="grid min-w-0 gap-1">
        Sort by
        <select
          className={fieldClassName}
          value={query.sort}
          onChange={(event) => {
            const sort = event.currentTarget.value;
            if (sort === "updated" || sort === "name") {
              onChange({ ...query, sort });
            }
          }}
        >
          <option value="updated">Last updated</option>
          <option value="name">Name (A–Z)</option>
        </select>
      </label>
      <button
        className="min-h-12 justify-self-end rounded-full px-4 text-accent hover:bg-highlight"
        type="button"
        onClick={() => onChange({ ...DEFAULT_CATALOG_QUERY })}
      >
        Clear all
      </button>
    </div>
  );
}
