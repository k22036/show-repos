import { RequestError } from "@octokit/request-error";
import { z } from "zod";

import { getAllRepos } from "../fetch_repos";
import { getUserData } from "../fetch_user";
import type { Catalog, Repository } from "./types";

const githubProfileSchema = z.object({
  login: z.string(),
  html_url: z.string(),
});

const githubRepositorySchema = z.object({
  id: z.int(),
  full_name: z.string(),
  name: z.string(),
  html_url: z.string(),
  description: z.string().nullish(),
  language: z.string().nullish(),
  updated_at: z.string().pipe(z.coerce.date()).nullish(),
  fork: z.boolean(),
  stargazers_count: z.int().optional(),
  forks_count: z.int().optional(),
  default_branch: z.string().optional(),
});

const errorMessages = {
  not_found: "GitHub user or repositories not found.",
  rate_limited: "GitHub API rate limit exceeded.",
  request_failed: "Could not load the GitHub catalog.",
};

export class CatalogLoadError extends Error {
  constructor(public readonly code: keyof typeof errorMessages) {
    super(errorMessages[code]);
    this.name = "CatalogLoadError";
  }
}

type GitHubRepository = Awaited<ReturnType<typeof getAllRepos>>[number];

const catalogTtlMs = 15 * 60 * 1_000;
const maxCachedCatalogs = 32;
const cachedCatalogs = new Map<
  string,
  { catalog: Catalog; expiresAt: number }
>();
const pendingCatalogs = new Map<string, Promise<Catalog>>();

export async function loadCatalog(login: string): Promise<Catalog> {
  if (process.env.NODE_ENV !== "development") {
    return fetchCatalog(login);
  }

  const cached = cachedCatalogs.get(login);
  if (cached && cached.expiresAt > Date.now()) {
    return structuredClone(cached.catalog);
  }

  const pending = pendingCatalogs.get(login);
  if (pending) {
    return structuredClone(await pending);
  }

  cachedCatalogs.delete(login);
  const request = fetchCatalog(login);
  pendingCatalogs.set(login, request);

  try {
    const catalog = await request;
    if (cachedCatalogs.size >= maxCachedCatalogs) {
      const oldest = cachedCatalogs.keys().next().value;
      if (oldest !== undefined) cachedCatalogs.delete(oldest);
    }
    cachedCatalogs.set(login, {
      catalog,
      expiresAt: Date.now() + catalogTtlMs,
    });
    return structuredClone(catalog);
  } finally {
    pendingCatalogs.delete(login);
  }
}

function normalizeRepository(repository: GitHubRepository): Repository {
  const {
    id,
    full_name: fullName,
    name,
    html_url: url,
    description,
    language,
    updated_at: updatedAt,
    fork,
    stargazers_count: stars,
    forks_count: forks,
    default_branch: defaultBranch,
  } = githubRepositorySchema.parse(repository);

  return {
    id,
    fullName,
    name,
    url,
    description: description ?? null,
    language: language ?? null,
    updatedAt: updatedAt?.toISOString() ?? null,
    fork,
    stars: stars ?? null,
    forks: forks ?? null,
    defaultBranch: defaultBranch ?? null,
  };
}

async function fetchCatalog(login: string): Promise<Catalog> {
  try {
    const { data } = await getUserData(login);
    const { login: ownerLogin, html_url: ownerUrl } =
      githubProfileSchema.parse(data);
    const repositories = await getAllRepos(login);

    return {
      owner: { login: ownerLogin, url: ownerUrl },
      items: repositories.map(normalizeRepository),
    };
  } catch (error) {
    if (error instanceof RequestError) {
      const headers = error.response?.headers;
      if (error.status === 404) throw new CatalogLoadError("not_found");
      if (
        error.status === 429 ||
        (error.status === 403 &&
          (headers?.["x-ratelimit-remaining"] === "0" ||
            headers?.["retry-after"] !== undefined ||
            /rate limit/i.test(error.message)))
      ) {
        throw new CatalogLoadError("rate_limited");
      }
    }

    throw new CatalogLoadError("request_failed");
  }
}
