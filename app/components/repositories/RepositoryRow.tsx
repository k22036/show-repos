import type { Repository } from "@/libs/catalog/types";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

export function RepositoryRow({ repository }: { repository: Repository }) {
  const { name, url, description, language, updatedAt, fork } = repository;
  const summary = description?.trim();

  return (
    <li className="grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-1 px-1 py-3 text-sm wrap-anywhere text-[var(--muted,#55574e)] @min-[40rem]:grid-cols-[minmax(0,1fr)_8rem_6rem]">
      <div className="col-span-full @min-[40rem]:col-span-1">
        <a
          className="text-base font-semibold text-[var(--accent,#315847)] underline focus-visible:outline-2 focus-visible:outline-offset-2"
          href={url}
        >
          {name}
        </a>
        {fork && (
          <span className="ms-2 rounded-sm bg-[var(--highlight,#dce8dd)] px-1.5 text-xs">
            Fork
          </span>
        )}
        {summary && <p className="mt-1 text-[var(--ink,#272824)]">{summary}</p>}
      </div>
      <div>
        <span className="sr-only">Primary language: </span>
        {language && (
          <span
            className="me-1.5 inline-block size-2 rounded-full bg-[var(--accent,#315847)]"
            aria-hidden="true"
          />
        )}
        {language || "Not set"}
      </div>
      <div>
        <span className="sr-only">Updated: </span>
        {updatedAt === null ? (
          "Unknown"
        ) : (
          <time className="whitespace-nowrap tabular-nums" dateTime={updatedAt}>
            {dateFormatter.format(Date.parse(updatedAt))}
          </time>
        )}
      </div>
    </li>
  );
}
