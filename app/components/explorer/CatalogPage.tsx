import type { ReactNode } from "react";

import { DEFAULT_CATALOG_OWNER } from "@/libs/catalog/defaults";
import type { CatalogOwner } from "@/libs/catalog/types";

import { SiteHeader } from "../header/SiteHeader";

export function CatalogPage({
  owner = DEFAULT_CATALOG_OWNER,
  total,
  children,
}: {
  owner?: CatalogOwner;
  total?: number;
  children: ReactNode;
}) {
  return (
    <>
      <SiteHeader owner={owner} />
      <main className="catalog-shell pt-8 pb-16 min-[600px]:pt-12">
        <h1 className="text-3xl font-semibold tracking-tight min-[600px]:text-5xl">
          Public Repositories
        </h1>
        {total !== undefined && (
          <p className="mt-3 text-sm text-muted tabular-nums">
            {total} {total === 1 ? "repository" : "repositories"} in total
          </p>
        )}
        <div className="mt-6">{children}</div>
      </main>
    </>
  );
}
