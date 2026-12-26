import {
  afterEach,
  beforeEach,
  describe,
  expect,
  mock,
  setSystemTime,
  test,
} from "bun:test";

import { Octokit } from "@octokit/rest";

const login = "example-owner";
const profileUrl = `https://api.github.com/users/${login}`;
const reposUrl = `${profileUrl}/repos`;
const token = "test-token";
const profile = {
  login,
  html_url: `https://github.com/${login}`,
  public_repos: 999,
};

const githubFetch =
  mock<(url: string, init?: RequestInit) => Promise<Response>>();
const octokit = new Octokit({ auth: token, request: { fetch: githubFetch } });
octokit.log.error = () => {};
await mock.module("../libs/octokit_auth", () => ({ octokit }));

const { CatalogLoadError, loadCatalog } =
  await import("../libs/catalog/loadCatalog");
const { getRepos } = await import("../libs/fetch_repos");
const { getUserData } = await import("../libs/fetch_user");

const environment: Record<string, string | undefined> = process.env;
const originalNodeEnv = environment.NODE_ENV;

beforeEach(() => {
  environment.NODE_ENV = "test";
  githubFetch.mockReset();
  githubFetch.mockImplementation(() => {
    throw new Error("Unexpected GitHub request");
  });
});
afterEach(() => {
  if (originalNodeEnv === undefined) {
    delete environment.NODE_ENV;
  } else {
    environment.NODE_ENV = originalNodeEnv;
  }
});

function createRepository(id: number) {
  return {
    id,
    name: `repo-${id}`,
    full_name: `${login}/repo-${id}`,
    html_url: `${profile.html_url}/repo-${id}`,
    description: null,
    private: false,
    fork: true,
    stargazers_count: 7,
    forks_count: 0,
    updated_at: "2026-12-16T08:00:00+09:00",
    default_branch: "trunk",
    temp_clone_token: "api-only-value",
  };
}

function repositoryPageUrl(page: number) {
  return `${reposUrl}?per_page=100&page=${page}`;
}

function mockProfile(user = profile) {
  githubFetch.mockResolvedValueOnce(Response.json(user));
}

function mockRepositoryPage(
  repositories: readonly object[],
  nextPage?: number,
) {
  const headers =
    nextPage === undefined
      ? undefined
      : { link: `<${repositoryPageUrl(nextPage)}>; rel="next"` };
  githubFetch.mockResolvedValueOnce(Response.json(repositories, { headers }));
}

describe("loadCatalog repository data", () => {
  test.each([
    { count: 0, lastPage: 1 },
    { count: 100, lastPage: 1 },
    { count: 101, lastPage: 2 },
    { count: 205, lastPage: 3 },
  ])("loads all $count public repositories", async ({ count, lastPage }) => {
    const repositories = Array.from({ length: count }, (_, index) =>
      createRepository(index + 1),
    );
    mockProfile();
    for (let page = 1; page <= lastPage; page += 1) {
      const start = (page - 1) * 100;
      mockRepositoryPage(
        repositories.slice(start, start + 100),
        page < lastPage ? page + 1 : undefined,
      );
    }

    const { owner, items } = await loadCatalog(login);

    expect(owner).toEqual({ login, url: profile.html_url });
    expect(items.map(({ id }) => id)).toEqual(repositories.map(({ id }) => id));
    expect(githubFetch.mock.calls.map(([url]) => url)).toEqual([
      profileUrl,
      `${reposUrl}?sort=created&direction=asc&per_page=100`,
      ...Array.from({ length: lastPage - 1 }, (_, index) =>
        repositoryPageUrl(index + 2),
      ),
    ]);
  });

  test("returns only catalog fields for public repositories, once per ID", async () => {
    const first = createRepository(1);
    const second = {
      ...createRepository(2),
      description: "Example",
      language: "TypeScript",
      fork: false,
      stargazers_count: 0,
      forks_count: 3,
    };
    const privateRepository = { ...createRepository(3), private: true };
    mockProfile();
    mockRepositoryPage([first], 2);
    mockRepositoryPage([
      { ...first, stargazers_count: 8 },
      second,
      privateRepository,
    ]);

    const catalog = await loadCatalog(login);

    expect(catalog).toEqual({
      owner: { login, url: profile.html_url },
      items: [
        {
          id: 1,
          name: "repo-1",
          fullName: `${login}/repo-1`,
          url: `${profile.html_url}/repo-1`,
          description: null,
          language: null,
          fork: true,
          stars: 8,
          forks: 0,
          updatedAt: "2026-12-15T23:00:00.000Z",
          defaultBranch: "trunk",
        },
        {
          id: 2,
          name: "repo-2",
          fullName: `${login}/repo-2`,
          url: `${profile.html_url}/repo-2`,
          description: "Example",
          language: "TypeScript",
          fork: false,
          stars: 0,
          forks: 3,
          updatedAt: "2026-12-15T23:00:00.000Z",
          defaultBranch: "trunk",
        },
      ],
    });
    const [, profileRequest] = githubFetch.mock.calls[0];
    expect(new Headers(profileRequest?.headers).get("authorization")).toBe(
      `token ${token}`,
    );
  });

  test("keeps repositories with unavailable metadata in the catalog", async () => {
    const missingMetadata = {
      stargazers_count: undefined,
      forks_count: undefined,
      default_branch: undefined,
    };
    mockProfile();
    mockRepositoryPage([
      { ...createRepository(1), ...missingMetadata, updated_at: null },
      { ...createRepository(2), ...missingMetadata, updated_at: undefined },
    ]);

    const { items } = await loadCatalog(login);

    expect(items).toMatchObject([
      { id: 1, updatedAt: null, stars: null, forks: null, defaultBranch: null },
      { id: 2, updatedAt: null, stars: null, forks: null, defaultBranch: null },
    ]);
    expect(githubFetch).toHaveBeenCalledTimes(2);
  });
});

describe("loadCatalog development cache", () => {
  const cacheTtlMs = 15 * 60 * 1_000;
  let now = Date.UTC(2026, 11, 20);

  beforeEach(() => {
    environment.NODE_ENV = "development";
    // Expire cache entries left by previous tests in this module.
    now += 2 * cacheTtlMs;
    setSystemTime(now);
  });

  afterEach(() => {
    setSystemTime();
  });

  test("shares one in-flight fetch and gives concurrent callers independent results", async () => {
    mockProfile();
    mockRepositoryPage([createRepository(1)], 2);
    mockRepositoryPage([createRepository(2)]);

    const [first, concurrent] = await Promise.all([
      loadCatalog(login),
      loadCatalog(login),
    ]);

    expect(first.items.map(({ id }) => id)).toEqual([1, 2]);
    expect(concurrent).toEqual(first);

    concurrent.items[0].name = "changed by a concurrent caller";
    const cached = await loadCatalog(login);
    expect(first.items[0].name).toBe("repo-1");
    expect(cached.items[0].name).toBe("repo-1");
    expect(githubFetch).toHaveBeenCalledTimes(3);
  });

  test("serves an independent copy of the cached catalog before expiration", async () => {
    mockProfile();
    mockRepositoryPage([createRepository(1), createRepository(2)]);
    const first = await loadCatalog(login);
    first.items[0].name = "changed after fetching";
    first.items.reverse();

    setSystemTime(now + cacheTtlMs - 1);
    const cached = await loadCatalog(login);

    expect(cached.items.map(({ id }) => id)).toEqual([1, 2]);
    expect(cached.items[0].name).toBe("repo-1");

    cached.items[0].name = "changed after reading from the cache";
    const nextCacheHit = await loadCatalog(login);
    expect(nextCacheHit.items[0].name).toBe("repo-1");
    expect(githubFetch).toHaveBeenCalledTimes(2);
  });

  test("refreshes at expiration and retries a failed refresh on the next call", async () => {
    mockProfile();
    mockRepositoryPage([createRepository(1)]);
    const first = await loadCatalog(login);
    expect(first.items.map(({ id }) => id)).toEqual([1]);

    setSystemTime(now + cacheTtlMs);
    mockProfile();
    mockRepositoryPage([createRepository(2)], 2);
    githubFetch.mockResolvedValueOnce(
      Response.json({ message: "Page failed" }, { status: 503 }),
    );
    await expect(loadCatalog(login)).rejects.toThrow(
      new CatalogLoadError("request_failed"),
    );

    mockProfile();
    mockRepositoryPage([createRepository(3)]);
    const retried = await loadCatalog(login);
    expect(retried.items.map(({ id }) => id)).toEqual([3]);
    expect(githubFetch).toHaveBeenCalledTimes(7);
  });

  test("caches catalogs separately by login", async () => {
    const otherUser = {
      login: "another-owner",
      html_url: "https://github.com/another-owner",
      public_repos: 0,
    };
    mockProfile();
    mockRepositoryPage([createRepository(1)]);
    mockProfile(otherUser);
    mockRepositoryPage([]);

    const first = await loadCatalog(login);
    const other = await loadCatalog(otherUser.login);
    const cached = await loadCatalog(login);

    expect(other).toEqual({
      owner: { login: otherUser.login, url: otherUser.html_url },
      items: [],
    });
    expect(cached).toEqual(first);
    expect(githubFetch).toHaveBeenCalledTimes(4);
  });

  test("evicts the oldest catalog after caching results for 33 users", async () => {
    const users = Array.from({ length: 33 }, (_, index) => {
      const username = `cache-owner-${index + 1}`;
      return {
        login: username,
        html_url: `https://github.com/${username}`,
        public_repos: 0,
      };
    });
    for (const user of users) {
      mockProfile(user);
      mockRepositoryPage([]);
      await loadCatalog(user.login);
    }
    const [oldest, secondOldest] = users;
    const initialRequestCount = users.length * 2;

    await loadCatalog(secondOldest.login);
    expect(githubFetch).toHaveBeenCalledTimes(initialRequestCount);

    mockProfile(oldest);
    mockRepositoryPage([]);
    await loadCatalog(oldest.login);
    expect(githubFetch).toHaveBeenCalledTimes(initialRequestCount + 2);
  });
});

test.each(["production", "test"] as const)(
  "loadCatalog fetches new data on each call in %s mode",
  async (nodeEnv) => {
    environment.NODE_ENV = nodeEnv;
    mockProfile();
    mockRepositoryPage([createRepository(1)]);
    mockProfile();
    mockRepositoryPage([createRepository(2)]);

    const first = await loadCatalog(login);
    const second = await loadCatalog(login);

    expect(first.items.map(({ id }) => id)).toEqual([1]);
    expect(second.items.map(({ id }) => id)).toEqual([2]);
    expect(githubFetch).toHaveBeenCalledTimes(4);
  },
);

describe("loadCatalog GitHub failures", () => {
  test.each([
    ["missing login", { login: undefined }],
    ["missing URL", { html_url: undefined }],
    ["malformed URL", { html_url: "broken-url" }],
  ] as const)(
    "rejects a profile with a %s before fetching repositories",
    async (_scenario, invalidMetadata) => {
      githubFetch.mockResolvedValueOnce(
        Response.json({ ...profile, ...invalidMetadata }),
      );

      await expect(loadCatalog(login)).rejects.toMatchObject({
        code: "request_failed",
      });
      expect(githubFetch).toHaveBeenCalledTimes(1);
    },
  );

  test.each([
    ["no name", { name: undefined }],
    ["no URL", { html_url: undefined }],
    ["a malformed URL", { html_url: "broken-url" }],
    ["a non-HTTP URL", { html_url: "ftp://github.com/example-owner/repo" }],
    ["no visibility", { private: undefined }],
    ["an object as its description", { description: { unexpected: true } }],
    ["a null star count", { stargazers_count: null }],
    ["a negative star count", { stargazers_count: -1 }],
    ["a fractional fork count", { forks_count: 1.5 }],
    ["a negative fork count", { forks_count: -1 }],
    ["an unsafe ID", { id: Number.MAX_SAFE_INTEGER + 1 }],
    ["a malformed update date", { updated_at: "invalid date" }],
    ["an impossible calendar date", { updated_at: "2026-02-30T00:00:00Z" }],
    ["an update date without an offset", { updated_at: "2026-12-20T12:00:00" }],
    ["a numeric update date", { updated_at: 1_800_000_000_000 }],
  ] as const)(
    "rejects the whole catalog when a repository has %s",
    async (_scenario, invalidMetadata) => {
      mockProfile();
      mockRepositoryPage([createRepository(1)], 2);
      mockRepositoryPage([{ ...createRepository(2), ...invalidMetadata }]);

      await expect(loadCatalog(login)).rejects.toMatchObject({
        code: "request_failed",
      });
      expect(githubFetch).toHaveBeenCalledTimes(3);
    },
  );

  test.each([409, 503])(
    "rejects the whole catalog when a later page returns HTTP %i",
    async (status) => {
      mockProfile();
      mockRepositoryPage([createRepository(1)], 2);
      githubFetch.mockResolvedValueOnce(
        Response.json({ message: "Page failed" }, { status }),
      );

      await expect(loadCatalog(login)).rejects.toThrow(
        new CatalogLoadError("request_failed"),
      );
      expect(githubFetch).toHaveBeenCalledTimes(3);
    },
  );

  test("rejects an invalid repository before a later page can replace it", async () => {
    const repository = createRepository(1);
    mockProfile();
    mockRepositoryPage([{ ...repository, forks_count: 1.5 }], 2);
    mockRepositoryPage([repository]);

    await expect(loadCatalog(login)).rejects.toMatchObject({
      code: "request_failed",
    });
    expect(githubFetch).toHaveBeenCalledTimes(2);
  });

  test.each<{
    scenario: string;
    status: number;
    code: InstanceType<typeof CatalogLoadError>["code"];
    headers?: HeadersInit;
    message?: string;
  }>([
    { scenario: "user not found", status: 404, code: "not_found" },
    { scenario: "too many requests", status: 429, code: "rate_limited" },
    {
      scenario: "exhausted primary limit",
      status: 403,
      headers: { "x-ratelimit-remaining": "0" },
      code: "rate_limited",
    },
    {
      scenario: "retry-after header",
      status: 403,
      headers: { "retry-after": "60" },
      code: "rate_limited",
    },
    {
      scenario: "secondary rate limit message",
      status: 403,
      message: "You have exceeded a secondary rate limit.",
      code: "rate_limited",
    },
    { scenario: "forbidden", status: 403, code: "request_failed" },
    { scenario: "unauthorized", status: 401, code: "request_failed" },
  ])(
    "maps HTTP $status ($scenario) to $code and sanitizes the error",
    async ({ status, code, headers, message = "GitHub request failed" }) => {
      githubFetch.mockResolvedValueOnce(
        Response.json({ message: `${message} ${token}` }, { status, headers }),
      );

      const error = await loadCatalog(login).catch((reason: unknown) => reason);

      expect(error).toBeInstanceOf(CatalogLoadError);
      expect(error).toMatchObject({
        code,
        message: new CatalogLoadError(code).message,
      });
      expect(error).not.toHaveProperty("cause");
      expect(error).not.toHaveProperty("request");
      expect(error).not.toHaveProperty("response");
      expect(githubFetch).toHaveBeenCalledTimes(1);
    },
  );

  test("rejects a pagination cycle before requesting a page again", async () => {
    mockProfile();
    mockRepositoryPage([createRepository(1)], 2);
    mockRepositoryPage([createRepository(2)], 3);
    mockRepositoryPage([createRepository(3)], 2);

    await expect(loadCatalog(login)).rejects.toThrow(
      new CatalogLoadError("request_failed"),
    );
    expect(githubFetch.mock.calls.map(([url]) => url)).toEqual([
      profileUrl,
      `${reposUrl}?sort=created&direction=asc&per_page=100`,
      repositoryPageUrl(2),
      repositoryPageUrl(3),
    ]);
  });

  test("does not follow a pagination link to a different origin", async () => {
    mockProfile();
    githubFetch.mockResolvedValueOnce(
      Response.json([createRepository(1)], {
        headers: { link: '<https://example.com/repos?page=2>; rel="next"' },
      }),
    );

    await expect(loadCatalog(login)).rejects.toThrow(
      new CatalogLoadError("request_failed"),
    );
    expect(githubFetch).toHaveBeenCalledTimes(2);
  });
});

describe("GitHub fetch helpers", () => {
  test("getUserData requests the specified profile", async () => {
    mockProfile();

    const { data } = await getUserData(login);

    expect(data).toMatchObject(profile);
    expect(githubFetch.mock.calls.map(([url]) => url)).toEqual([profileUrl]);
  });

  test("getRepos requests the default user's repository list by update time", async () => {
    const repository = createRepository(1);
    mockRepositoryPage([repository]);

    const { data } = await getRepos();

    expect(data).toHaveLength(1);
    expect(data[0]).toMatchObject(repository);
    expect(githubFetch.mock.calls.map(([url]) => url)).toEqual([
      "https://api.github.com/users/k22036/repos?sort=updated&per_page=100",
    ]);
  });
});
