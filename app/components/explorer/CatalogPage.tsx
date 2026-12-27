import type { ReactNode } from "react";

import { DEFAULT_CATALOG_OWNER } from "@/libs/catalog/defaults";
import type { CatalogOwner } from "@/libs/catalog/types";

import { SiteHeader } from "../header/SiteHeader";
import { OwnerSelector } from "../owner/OwnerSelector";

export function CatalogPage({
  owner = DEFAULT_CATALOG_OWNER,
  total,
  selectedLogin,
  children,
}: {
  owner?: CatalogOwner | null;
  selectedLogin?: string;
  total?: number;
  children: ReactNode;
}) {
  return (
    <>
      {owner && <SiteHeader owner={owner} />}
      <main className="catalog-shell pt-8 pb-16 min-[600px]:pt-12">
        <h1 className="text-3xl font-semibold tracking-tight min-[600px]:text-5xl">
          Public Repositories
        </h1>
        {total !== undefined && (
          <p className="mt-3 text-sm text-muted tabular-nums">
            {total} {total === 1 ? "repository" : "repositories"} in total
          </p>
        )}
        <OwnerSelector login={selectedLogin ?? owner?.login ?? ""} />
        <div className="mt-6">{children}</div>
      </main>
    </>
  );
}
