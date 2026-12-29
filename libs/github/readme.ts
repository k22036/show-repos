import "server-only";

import { RequestError } from "@octokit/request-error";
import { z } from "zod";

import { ownerLoginSchema } from "../catalog/ownerLogin";
import { httpStatus } from "../httpStatus";
import { publicOctokit } from "../octokit_auth";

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
});

export type Readme = { markdown: string; url: string };

type ReadmeRepository = z.infer<typeof readmeRepositorySchema>;
type ReadmeResult = {
  readme: Readme;
  etag?: string;
};
type CachedReadme = ReadmeResult & { expiresAt: number };

const readmeTtlMs = 60_000;
const maxCachedReadmes = 32;
const cachedReadmes = new Map<string, CachedReadme>();
const pendingReadmes = new Map<string, Promise<ReadmeResult | null>>();

export async function getReadme(
  repository: ReadmeRepository,
): Promise<Readme | null> {
  const key = repository.join("/").toLowerCase();
  const cached = cachedReadmes.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.readme;

  const pending = pendingReadmes.get(key);
  if (pending) return (await pending)?.readme ?? null;

  const request = fetchReadme(repository, cached);
  pendingReadmes.set(key, request);

  try {
    const result = await request;
    cachedReadmes.delete(key);
    if (!result) return null;
    if (cachedReadmes.size >= maxCachedReadmes) {
      const oldest = cachedReadmes.keys().next().value;
      if (oldest !== undefined) cachedReadmes.delete(oldest);
    }
    cachedReadmes.set(key, { ...result, expiresAt: Date.now() + readmeTtlMs });
    return result.readme;
  } finally {
    pendingReadmes.delete(key);
  }
}

async function fetchReadme(
  [owner, repo]: ReadmeRepository,
  previous?: ReadmeResult,
): Promise<ReadmeResult | null> {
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

    return {
      readme: {
        markdown: Buffer.from(readme.content, "base64").toString("utf8"),
        url: readme.html_url,
      },
      etag: headers.etag,
    };
  } catch (error) {
    if (error instanceof RequestError) {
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
