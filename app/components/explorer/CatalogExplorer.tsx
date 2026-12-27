"use client";

import { Suspense, useLayoutEffect, useState } from "react";

import { useCatalogQuery } from "@/app/hooks/useCatalogQuery";
import { DEFAULT_CATALOG_QUERY } from "@/libs/catalog/defaults";
import { selectRepositories } from "@/libs/catalog/selectRepositories";
import type { CatalogQuery, Repository } from "@/libs/catalog/types";

import { SearchControls } from "../search/SearchControls";
import { RepositoryStatistics } from "../statistics/RepositoryStatistics";
import { CatalogResults } from "./CatalogResults";

export function CatalogExplorer({ items }: { items: readonly Repository[] }) {
  const [query, setQuery] = useState(DEFAULT_CATALOG_QUERY);
  const results = selectRepositories(items, query);

  return (
    <div className="space-y-6">
      {/* Keep the prerendered list mounted while the URL query resolves. */}
      <Suspense>
        <CatalogSearch items={items} onQueryChange={setQuery} />
      </Suspense>
      <RepositoryStatistics items={results} />
      <CatalogResults items={results} />
    </div>
  );
}

function CatalogSearch({
  items,
  onQueryChange,
}: {
  items: readonly Repository[];
  onQueryChange: (query: CatalogQuery) => void;
}) {
  const { query, setQuery } = useCatalogQuery();
  useLayoutEffect(() => {
    onQueryChange(query);
  }, [query, onQueryChange]);

  return (
    <SearchControls
      items={items}
      query={query}
      onChange={(next) => void setQuery(next)}
    />
  );
}
