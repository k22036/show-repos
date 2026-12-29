import {
  afterEach,
  beforeEach,
  expect,
  mock,
  setSystemTime,
  test,
} from "bun:test";

import { readmeFetch } from "./fixtures/octokit";

await mock.module("server-only", () => ({}));
const { getReadme } = await import("../libs/github/readme");

const now = Date.UTC(2026, 11, 20);
const ttlMs = 60_000;
const owner = "example-owner";

beforeEach(() => {
  readmeFetch.mockReset();
  readmeFetch.mockImplementation(() => {
    throw new Error("Unexpected GitHub README request.");
  });
  setSystemTime(now);
});

afterEach(() => setSystemTime());

test("shares one GitHub request across concurrent lookups and subsequent fresh hits", async () => {
  const { promise, resolve } = Promise.withResolvers<Response>();
  readmeFetch.mockReturnValueOnce(promise);

  const first = getReadme([owner, "shared-repo"]);
  const concurrent = getReadme([owner.toUpperCase(), "Shared-Repo"]);
  resolve(githubReadme("shared-repo", "# Shared README", '"shared"'));

  const result = await first;
  expect(result?.markdown).toBe("# Shared README");
  expect(await concurrent).toEqual(result);

  setSystemTime(now + ttlMs - 1);
  expect(await getReadme([owner, "shared-repo"])).toEqual(result);
  expect(readmeFetch).toHaveBeenCalledTimes(1);
});

test("revalidates an expired README with its ETag and handles changed content", async () => {
  const repo = "updated-repo";
  readmeFetch
    .mockResolvedValueOnce(githubReadme(repo, "# Original", '"original"'))
    .mockResolvedValueOnce(new Response(null, { status: 304 }))
    .mockResolvedValueOnce(githubReadme(repo, "# Updated", '"updated"'));

  const first = await getReadme([owner, repo]);
  expect(first?.markdown).toBe("# Original");
  expect(requestEtag(0)).toBeNull();

  setSystemTime(now + ttlMs);
  const unchanged = await getReadme([owner, repo]);
  expect(unchanged).toEqual(first);
  expect(requestEtag(1)).toBe('"original"');

  setSystemTime(now + 2 * ttlMs - 1);
  expect(await getReadme([owner, repo])).toEqual(unchanged);
  expect(readmeFetch).toHaveBeenCalledTimes(2);

  setSystemTime(now + 2 * ttlMs);
  expect((await getReadme([owner, repo]))?.markdown).toBe("# Updated");
  expect(requestEtag(2)).toBe('"original"');
});

test("replaces an expired README with a short-lived missing result", async () => {
  const repo = "removed-repo";
  const missingTtlMs = 15_000;
  readmeFetch
    .mockResolvedValueOnce(
      githubReadme(repo, "# Previously public", '"public"'),
    )
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(githubReadme(repo, "# Restored", '"restored"'));

  expect((await getReadme([owner, repo]))?.markdown).toBe(
    "# Previously public",
  );
  setSystemTime(now + ttlMs);
  expect(await getReadme([owner, repo])).toBeNull();
  expect(requestEtag(1)).toBe('"public"');

  setSystemTime(now + ttlMs + missingTtlMs - 1);
  expect(await getReadme([owner, repo])).toBeNull();
  expect(readmeFetch).toHaveBeenCalledTimes(2);

  setSystemTime(now + ttlMs + missingTtlMs);
  expect((await getReadme([owner, repo]))?.markdown).toBe("# Restored");
  expect(readmeFetch).toHaveBeenCalledTimes(3);
  expect(requestEtag(2)).toBeNull();
});

test("retries a failed revalidation without extending the cached README's freshness", async () => {
  const repo = "unavailable-repo";
  readmeFetch
    .mockResolvedValueOnce(githubReadme(repo, "# Original", '"original"'))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response(null, { status: 304 }));

  await getReadme([owner, repo]);
  setSystemTime(now + ttlMs);

  await expect(getReadme([owner, repo])).rejects.toMatchObject({ status: 503 });
  expect((await getReadme([owner, repo]))?.markdown).toBe("# Original");
  expect(readmeFetch).toHaveBeenCalledTimes(3);
  expect(requestEtag(2)).toBe('"original"');
});

test.each([
  {
    name: "the primary rate limit",
    repo: "primary-limit",
    status: 403,
    headers: new Headers({
      "x-ratelimit-remaining": "0",
      "x-ratelimit-reset": String(now / 1_000 + 40),
    }),
    waitMs: 40_000,
  },
  {
    name: "the Retry-After delay",
    repo: "retry-after",
    status: 429,
    headers: new Headers({ "retry-after": "20" }),
    waitMs: 20_000,
  },
  {
    name: "a secondary rate limit without a retry time",
    repo: "secondary-limit",
    status: 403,
    headers: new Headers({
      "x-ratelimit-remaining": "10",
      "x-ratelimit-reset": String(now / 1_000 + 120),
    }),
    waitMs: 60_000,
  },
])(
  "pauses uncached README requests for $name",
  async ({ repo, status, headers, waitMs }) => {
    const cachedRepo = `${repo}-cached`;
    const otherRepo = `${repo}-other`;
    readmeFetch
      .mockResolvedValueOnce(githubReadme(cachedRepo, "# Cached", '"cached"'))
      .mockResolvedValueOnce(
        Response.json(
          { message: "API rate limit exceeded" },
          { status, headers },
        ),
      )
      .mockResolvedValueOnce(
        githubReadme(otherRepo, "# Recovered", '"recovered"'),
      );

    const cached = await getReadme([owner, cachedRepo]);
    await expect(getReadme([owner, repo])).rejects.toMatchObject({ status });
    setSystemTime(now + waitMs - 1);
    await expect(getReadme([owner, otherRepo])).rejects.toThrow("rate limited");
    expect(await getReadme([owner, cachedRepo])).toEqual(cached);
    expect(readmeFetch).toHaveBeenCalledTimes(2);

    setSystemTime(now + waitMs);
    expect((await getReadme([owner, otherRepo]))?.markdown).toBe("# Recovered");
    expect(readmeFetch).toHaveBeenCalledTimes(3);
  },
);

function requestEtag(index: number) {
  const [, request] = readmeFetch.mock.calls[index];
  return new Headers(request?.headers).get("if-none-match");
}

function githubReadme(repo: string, markdown: string, etag: string) {
  return Response.json(
    {
      encoding: "base64",
      content: Buffer.from(markdown).toString("base64"),
      html_url: `https://github.com/${owner}/${repo}/blob/main/README.md`,
      path: "README.md",
    },
    { headers: { etag } },
  );
}
