import type { Repository } from "@/libs/catalog/types";

const dateFormatter = new Intl.DateTimeFormat("ja-JP", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "UTC",
});

export function RepositoryRow({ repository }: { repository: Repository }) {
  const { name, url, description, language, updatedAt, fork } = repository;
  const summary = description?.trim();

  return (
    <li className="flex flex-wrap items-baseline gap-x-4 gap-y-1.5 border-be border-[color:var(--line,#d9d8cf)] px-1 py-3 text-sm leading-normal wrap-anywhere text-[color:var(--muted,#55574e)] @min-[40rem]/repositories:grid @min-[40rem]/repositories:grid-cols-[minmax(0,1fr)_8rem_6rem] @min-[40rem]/repositories:gap-x-6">
      <div className="w-full min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <a
            className="min-w-0 rounded-xs text-base leading-normal font-semibold text-[color:var(--accent,#315847)] underline underline-offset-[0.18em] focus-visible:outline-2 focus-visible:outline-offset-2"
            href={url}
          >
            {name}
          </a>
          {fork && (
            <span className="rounded-sm bg-[var(--highlight,#dce8dd)] px-1.5 text-xs leading-normal font-semibold text-[color:var(--accent,#315847)]">
              Fork
            </span>
          )}
        </div>
        {summary && (
          <p className="mt-1 text-[color:var(--ink,#272824)]">{summary}</p>
        )}
      </div>
      <div className="min-w-0">
        <span className="sr-only">主な言語：</span>
        {language && (
          <span
            className="me-1.5 inline-block size-[0.5em] rounded-full bg-[var(--accent,#315847)] align-[0.1em]"
            aria-hidden="true"
          />
        )}
        {language || "未設定"}
      </div>
      <div>
        <span className="sr-only">更新日：</span>
        <time className="tabular-nums" dateTime={updatedAt}>
          {dateFormatter.format(Date.parse(updatedAt))}
        </time>
      </div>
    </li>
  );
}
