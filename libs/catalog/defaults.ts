import type { CatalogQuery } from "./types";

export const DEFAULT_CATALOG_QUERY: Readonly<CatalogQuery> = {
  q: "",
  language: "",
  fork: "all",
  sort: "updated",
};
