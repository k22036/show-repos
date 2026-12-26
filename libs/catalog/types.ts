export interface CatalogOwner {
  login: string;
  url: string;
}

export interface Repository {
  id: number;
  fullName: string;
  name: string;
  url: string;
  description: string | null;
  language: string | null;
  /** ISO 8601 timestamp in UTC, or null if unavailable. */
  updatedAt: string | null;
  fork: boolean;
  stars: number | null;
  forks: number | null;
  defaultBranch: string | null;
}

export interface Catalog {
  owner: CatalogOwner;
  items: Repository[];
}

export interface CatalogQuery {
  q: string;
  /** An empty string includes all languages, including repositories without one. */
  language: string;
  fork: "all" | "exclude" | "only";
  sort: "updated" | "name";
}
