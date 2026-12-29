import { mock } from "bun:test";

import { Octokit } from "@octokit/rest";

export const catalogToken = "test-token";
export const catalogFetch =
  mock<(url: string, init?: RequestInit) => Promise<Response>>();
export const readmeFetch =
  mock<(url: string, init?: RequestInit) => Promise<Response>>();

const octokit = new Octokit({
  auth: catalogToken,
  request: { fetch: catalogFetch },
});
octokit.log.error = () => {};
const publicOctokit = new Octokit({ request: { fetch: readmeFetch } });
publicOctokit.log.error = () => {};

await mock.module("../../libs/octokit_auth", () => ({
  octokit,
  publicOctokit,
}));
