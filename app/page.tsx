import { NuqsAdapter } from "nuqs/adapters/next/app";
import { Suspense } from "react";

import {
  DEFAULT_CATALOG_OWNER,
  DEFAULT_CATALOG_QUERY,
} from "@/libs/catalog/defaults";
import { loadCatalog } from "@/libs/catalog/loadCatalog";
import { selectRepositories } from "@/libs/catalog/selectRepositories";

import { CatalogExplorer } from "./components/explorer/CatalogExplorer";
import { CatalogPage } from "./components/explorer/CatalogPage";
import { CatalogResults } from "./components/explorer/CatalogResults";

export const revalidate = 3600;

export default async function Home() {
  const { owner, items } = await loadCatalog(DEFAULT_CATALOG_OWNER.login);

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
        <Suspense
          fallback={
            <CatalogResults
              items={selectRepositories(items, DEFAULT_CATALOG_QUERY)}
            />
          }
        >
          <NuqsAdapter>
            <CatalogExplorer items={items} />
          </NuqsAdapter>
        </Suspense>
      )}
    </CatalogPage>
  );
}
