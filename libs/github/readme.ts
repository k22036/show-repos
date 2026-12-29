import "server-only";

import { RequestError } from "@octokit/request-error";
import { z } from "zod";

import { ownerLoginSchema } from "../catalog/ownerLogin";
import { httpStatus } from "../httpStatus";
import { createMemoryCache } from "../memoryCache";
import { publicOctokit } from "../octokit_auth";
import { getGitHubRetryTime, isGitHubRateLimit } from "./rateLimit";

export const readmeRepositorySchema = z.tuple([
  ownerLoginSchema,
  z
    .string()
    .max(100)
    .regex(/^[a-z\d_.-]+$/i)
    .refine((name) => name !== "." && name !== ".."),
]);

const githubReadmeSchema = z.object({
  encoding: z.literal("base64"),
  content: z.string(),
  html_url: z.url({ protocol: /^https$/, hostname: /^github\.com$/ }),
  path: z.string().min(1),
});

export type Readme = { markdown: string; url: string; rootUrl?: string };

type ReadmeRepository = z.infer<typeof readmeRepositorySchema>;
type ReadmeResult = {
  readme: Readme;
  etag?: string;
};
const loadReadme = createMemoryCache<ReadmeResult | null>({
  maxEntries: 32,
  getTtlMs: (result) => (result === null ? 15_000 : 60_000),
});
let retryReadmeAt = 0;

export async function getReadme(
  repository: ReadmeRepository,
): Promise<Readme | null> {
  const key = repository.join("/").toLowerCase();
  const result = await loadReadme(key, (previous) =>
    fetchReadme(repository, previous),
  );
  return result?.readme ?? null;
}

async function fetchReadme(
  [owner, repo]: ReadmeRepository,
  previous: ReadmeResult | null | undefined,
): Promise<ReadmeResult | null> {
  if (retryReadmeAt > Date.now()) {
    throw new Error("GitHub README requests are temporarily rate limited.");
  }
  retryReadmeAt = 0;

  const etag = previous?.etag;
  try {
    // This client has no token, so GitHub only returns public READMEs.
    const { data, headers } = await publicOctokit.rest.repos.getReadme({
      owner,
      repo,
      headers: etag ? { "if-none-match": etag } : undefined,
      // Every consumer shares the same upstream deadline.
      request: { signal: AbortSignal.timeout(10_000) },
    });
    const readme = githubReadmeSchema.parse(data);
    const rootUrl = new URL(readme.html_url);
    const fileSegments = readme.path.split("/").length;
    rootUrl.pathname = `${rootUrl.pathname.split("/").slice(0, -fileSegments).join("/")}/`;

    return {
      readme: {
        markdown: Buffer.from(readme.content, "base64").toString("utf8"),
        url: readme.html_url,
        rootUrl: rootUrl.href,
      },
      etag: headers.etag,
    };
  } catch (error) {
    if (error instanceof RequestError) {
      if (isGitHubRateLimit(error)) {
        retryReadmeAt = Math.max(retryReadmeAt, getGitHubRetryTime(error));
      }
      if (error.status === httpStatus.notFound) return null;
      if (error.status === httpStatus.notModified && previous && etag) {
        return {
          readme: previous.readme,
          etag: error.response?.headers.etag ?? etag,
        };
      }
    }
    throw error;
  }
}
