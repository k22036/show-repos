import { RequestError } from "@octokit/request-error";
import { z } from "zod";

import { getAllRepos } from "../fetch_repos";
import { getUserData } from "../fetch_user";
import { createMemoryCache, shareInFlight } from "../memoryCache";
import type { Catalog } from "./types";

const githubProfileSchema = z.object({
  login: z.string(),
  html_url: z.httpUrl(),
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

const loadDevelopmentCatalog = createMemoryCache<Catalog>({
  maxEntries: 32,
  getTtlMs: () => 15 * 60 * 1_000,
});
const loadCatalogInFlight = shareInFlight<Catalog>();

export async function loadCatalog(login: string): Promise<Catalog> {
  const load =
    process.env.NODE_ENV === "development"
      ? loadDevelopmentCatalog
      : loadCatalogInFlight;
  return structuredClone(await load(login, () => fetchCatalog(login)));
}

async function fetchCatalog(login: string): Promise<Catalog> {
  try {
    const { data } = await getUserData(login);
    const { login: ownerLogin, html_url: ownerUrl } =
      githubProfileSchema.parse(data);
    const items = await getAllRepos(login);

    return {
      owner: { login: ownerLogin, url: ownerUrl },
      items,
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
