"use client";

import { useCatalogQuery } from "@/app/hooks/useCatalogQuery";
import { selectRepositories } from "@/libs/catalog/selectRepositories";
import type { Repository } from "@/libs/catalog/types";

import { SearchControls } from "../search/SearchControls";
import { CatalogResults } from "./CatalogResults";

export function CatalogExplorer({ items }: { items: readonly Repository[] }) {
  const { query, setQuery } = useCatalogQuery();
  const matches = selectRepositories(items, query);

  return (
    <div className="space-y-6">
      <SearchControls
        items={items}
        query={query}
        onChange={(next) => void setQuery(next)}
      />
      <CatalogResults items={matches} />
    </div>
  );
}
