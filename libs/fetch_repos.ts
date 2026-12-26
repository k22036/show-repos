import type { RestEndpointMethodTypes } from "@octokit/rest";
import { z } from "zod";

import type { Repository } from "./catalog/types";
import { octokit } from "./octokit_auth";

type RepositoryPage =
  RestEndpointMethodTypes["repos"]["listForUser"]["response"];

const githubRepositorySchema = z.object({
  id: z.int(),
  full_name: z.string(),
  name: z.string(),
  html_url: z.httpUrl(),
  description: z.string().nullish(),
  language: z.string().nullish(),
  updated_at: z.iso.datetime({ offset: true }).pipe(z.coerce.date()).nullish(),
  fork: z.boolean(),
  stargazers_count: z.int().nonnegative().optional(),
  forks_count: z.int().nonnegative().optional(),
  default_branch: z.string().optional(),
});

const repositoriesPerPage = 100;

export function getRepos() {
  return octokit.rest.repos.listForUser({
    username: "k22036",
    sort: "updated",
    per_page: repositoriesPerPage,
  });
}

export async function getAllRepos(username: string): Promise<Repository[]> {
  const endpoint = octokit.rest.repos.listForUser.endpoint({
    username,
    // Updates to existing repositories do not change their page position.
    sort: "created",
    direction: "asc",
    per_page: repositoriesPerPage,
  });
  const apiOrigin = new URL(endpoint.url).origin;
  const repositories = new Map<Repository["id"], Repository>();
  const visitedPages = new Set<string>();
  let url: URL | undefined = new URL(endpoint.url);

  // Octokit paginate treats HTTP 409 as an empty final page.
  while (url) {
    if (url.origin !== apiOrigin) {
      throw new Error(
        "GitHub returned a pagination link outside its API origin.",
      );
    }
    url.hash = "";
    const pageUrl = url.href;
    if (visitedPages.has(pageUrl)) {
      throw new Error("GitHub returned a repeated pagination link.");
    }
    visitedPages.add(pageUrl);

    const response: Pick<RepositoryPage, "data" | "headers"> =
      await octokit.request<RepositoryPage["data"]>({
        method: endpoint.method,
        headers: endpoint.headers,
        url: pageUrl,
      });
    const { data, headers } = response;
    if (!Array.isArray(data)) {
      throw new Error("GitHub returned an invalid repository list.");
    }

    for (const repository of data) {
      if (typeof repository.private !== "boolean") {
        throw new Error("GitHub returned invalid repository visibility.");
      }
      if (!repository.private) {
        const item = normalizeRepository(repository);
        repositories.set(item.id, item);
      }
    }

    const next = headers.link?.match(/<([^<>]+)>;\s*rel="next"/)?.[1];
    url = next ? new URL(next, url) : undefined;
  }

  return [...repositories.values()];
}

function normalizeRepository(repository: unknown): Repository {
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
