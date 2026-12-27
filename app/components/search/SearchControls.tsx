import { useId } from "react";

import { DEFAULT_CATALOG_QUERY } from "@/libs/catalog/defaults";
import type { CatalogQuery, Repository } from "@/libs/catalog/types";

import { isComposing, useSearchShortcut } from "./useSearchShortcut";

interface SearchControlsProps {
  items: readonly Repository[];
  query: CatalogQuery;
  onChange: (nextQuery: CatalogQuery) => void;
}

const fieldClassName =
  "min-h-12 w-full rounded-lg border border-muted bg-canvas px-2 text-sm text-ink";

function getLanguageOptions(
  items: readonly Repository[],
  selectedLanguage: string,
) {
  const languages = new Set<string>();
  for (const { language } of items) {
    if (language) languages.add(language);
  }
  if (selectedLanguage) languages.add(selectedLanguage);
  return [...languages].toSorted((a, b) => a.localeCompare(b, "en"));
}

export function SearchControls({
  items,
  query,
  onChange,
}: SearchControlsProps) {
  const searchId = useId();
  const { searchInput, slashShortcutEnabled, updateSlashShortcut } =
    useSearchShortcut();
  const languageOptions = getLanguageOptions(items, query.language);

  return (
    <div
      role="search"
      aria-label="Repositories"
      className="grid grid-cols-2 items-end gap-3 rounded-xl border border-line bg-highlight/30 p-3 text-sm font-medium min-[600px]:p-4 min-[768px]:grid-cols-4 min-[900px]:grid-cols-[minmax(0,1fr)_11rem_9rem_10rem_auto]"
    >
      <div className="col-span-full grid min-w-0 gap-1 min-[900px]:col-span-1">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <label htmlFor={searchId}>Search repositories</label>
          <label className="flex min-h-6 items-center gap-2 font-normal text-muted">
            <input
              className="accent-accent"
              type="checkbox"
              checked={slashShortcutEnabled ?? true}
              onChange={(event) =>
                updateSlashShortcut(event.currentTarget.checked)
              }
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
      <label className="col-span-full grid min-w-0 gap-1 min-[400px]:col-span-1">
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
        className="-col-end-1 min-h-12 justify-self-end rounded-full px-4 text-accent hover:bg-highlight"
        type="button"
        onClick={() => onChange({ ...DEFAULT_CATALOG_QUERY })}
      >
        Clear all
      </button>
    </div>
  );
}
