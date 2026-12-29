import { NuqsAdapter } from "nuqs/adapters/next/app";

import type { Catalog } from "@/libs/catalog/types";

import { CatalogExplorer } from "./CatalogExplorer";
import { CatalogPage } from "./CatalogPage";

export function CatalogContent({ owner, items }: Catalog) {
  return (
    <CatalogPage owner={owner} total={items.length}>
      {items.length === 0 ? (
        <div className="rounded-xl border border-line p-6">
          <h2 className="text-xl">No public repositories</h2>
          <p className="mt-2 text-sm text-muted">
            @{owner.login} has no public repositories on GitHub.
          </p>
        </div>
      ) : (
        <NuqsAdapter>
          <CatalogExplorer key={owner.login} items={items} />
        </NuqsAdapter>
      )}
    </CatalogPage>
  );
}
