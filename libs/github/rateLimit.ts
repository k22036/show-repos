import type { RequestError } from "@octokit/request-error";

import { httpStatus } from "../httpStatus";

export function isGitHubRateLimit(error: RequestError) {
  const headers = error.response?.headers;
  return (
    error.status === httpStatus.tooManyRequests ||
    (error.status === httpStatus.forbidden &&
      (headers?.["x-ratelimit-remaining"] === "0" ||
        headers?.["retry-after"] !== undefined ||
        /rate limit/i.test(error.message)))
  );
}

export function getGitHubRetryTime(error: RequestError) {
  const now = Date.now();
  const headers = error.response?.headers;
  const retryAfter = now + Number(headers?.["retry-after"]) * 1_000;
  const resetAt = Number(headers?.["x-ratelimit-reset"]) * 1_000;
  const retryAt = Math.max(
    Number.isFinite(retryAfter) ? retryAfter : now,
    headers?.["x-ratelimit-remaining"] === "0" && Number.isFinite(resetAt)
      ? resetAt
      : now,
  );
  return retryAt > now ? retryAt : now + 60_000;
}
