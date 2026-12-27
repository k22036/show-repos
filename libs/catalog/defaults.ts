import type { CatalogOwner, CatalogQuery } from "./types";

export const DEFAULT_CATALOG_OWNER: Readonly<CatalogOwner> = {
  login: "k22036",
  url: "https://github.com/k22036",
};

export const DEFAULT_CATALOG_QUERY: Readonly<CatalogQuery> = {
  q: "",
  language: "",
  fork: "all",
  sort: "updated",
};
