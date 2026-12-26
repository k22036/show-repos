import { RequestError } from "@octokit/request-error";

import { getAllRepos } from "../fetch_repos";
import { getUserData } from "../fetch_user";
import type { Catalog, Repository } from "./types";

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
  const { id, updated_at, stargazers_count, forks_count, default_branch } =
    repository;

  if (
    !Number.isSafeInteger(id) ||
    !updated_at ||
    stargazers_count === undefined ||
    forks_count === undefined ||
    default_branch === undefined
  ) {
    throw new Error("GitHub omitted or returned invalid repository metadata.");
  }

  return {
    id,
    fullName: repository.full_name,
    name: repository.name,
    url: repository.html_url,
    description: repository.description ?? null,
    language: repository.language ?? null,
    updatedAt: new Date(updated_at).toISOString(),
    fork: repository.fork,
    stars: stargazers_count,
    forks: forks_count,
    defaultBranch: default_branch,
  };
}

async function fetchCatalog(login: string): Promise<Catalog> {
  try {
    const { data: user } = await getUserData(login);
    const repositories = await getAllRepos(login);

    return {
      owner: { login: user.login, url: user.html_url },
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
