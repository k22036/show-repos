import type { Repository } from "@/libs/catalog/types";

import { RepositoryList } from "../repositories/RepositoryList";

export function CatalogResults({ items }: { items: readonly Repository[] }) {
  return (
    <section aria-label="Repository results">
      <p role="status" className="mb-3 text-sm text-muted tabular-nums">
        {items.length} {items.length === 1 ? "result" : "results"}
      </p>
      {items.length === 0 ? (
        <div className="rounded-xl border border-line p-6">
          <h2 className="text-xl">No matching repositories</h2>
          <p className="mt-2 text-sm text-muted">
            Change your search or clear filters to see more repositories.
          </p>
        </div>
      ) : (
        <RepositoryList items={items} />
      )}
    </section>
  );
}
