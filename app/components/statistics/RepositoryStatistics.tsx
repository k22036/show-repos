import { getRepositoryStatistics } from "@/libs/catalog/statistics";
import type { Repository } from "@/libs/catalog/types";

export function RepositoryStatistics({
  items,
}: {
  items: readonly Repository[];
}) {
  const statistics = getRepositoryStatistics(items);
  const maxCount = statistics.languages[0]?.[1] ?? 0;

  return (
    <details className="rounded-xl border border-line bg-highlight/30">
      <summary className="cursor-pointer rounded-xl px-4 py-3 font-medium text-accent">
        Repository statistics
      </summary>
      <section
        aria-label="Repository statistics"
        className="grid gap-6 border-t border-line p-4"
      >
        <p className="text-sm text-muted">
          Based on {items.length} matching{" "}
          {items.length === 1 ? "repository" : "repositories"}.
        </p>
        <dl className="grid grid-cols-1 gap-3 min-[600px]:grid-cols-3">
          <div>
            <dt className="text-sm text-muted">Total stars</dt>
            <dd className="text-2xl tabular-nums">{statistics.stars}</dd>
            {statistics.missingStars > 0 && (
              <p className="text-sm text-muted">
                Excludes {statistics.missingStars} unavailable{" "}
                {statistics.missingStars === 1 ? "value" : "values"}.
              </p>
            )}
          </div>
          <div>
            <dt className="text-sm text-muted">Total forks received</dt>
            <dd className="text-2xl tabular-nums">{statistics.forks}</dd>
            {statistics.missingForks > 0 && (
              <p className="text-sm text-muted">
                Excludes {statistics.missingForks} unavailable{" "}
                {statistics.missingForks === 1 ? "value" : "values"}.
              </p>
            )}
          </div>
          <div>
            <dt className="text-sm text-muted">Repositories that are forks</dt>
            <dd className="text-2xl tabular-nums">
              {statistics.forkedRepositories}
            </dd>
          </div>
        </dl>
        <div>
          <h2 className="text-xl">Repositories by primary language</h2>
          <p className="mt-1 text-sm text-muted">
            Repository counts, not lines of code.
          </p>
          {items.length === 0 ? (
            <p className="mt-4 text-sm text-muted">
              No repositories to summarize.
            </p>
          ) : (
            <ul className="mt-4 grid gap-3">
              {statistics.languages.map(([language, count]) => (
                <li key={language === null ? "unset:" : `language:${language}`}>
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="min-w-0 break-words">
                      {language ?? "No primary language"}
                    </span>
                    <span className="shrink-0 tabular-nums">{count}</span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="mt-1 h-2 overflow-hidden rounded-full bg-line"
                  >
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${(count / maxCount) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </details>
  );
}
