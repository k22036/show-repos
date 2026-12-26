import { expect, test } from "bun:test";

import { createNextProductionProject } from "./fixtures/next-production";

const login = "k22036";
const ownerUrl = `https://github.com/${login}`;
const profilePath = `/users/${login}`;
const repositoriesPath = `${profilePath}/repos`;
const firstPagePath = `${repositoriesPath}?sort=created&direction=asc&per_page=100`;
const catalogRequests = [profilePath, firstPagePath, `${firstPagePath}&page=2`];

test("the production home page preserves its repository list on failed ISR and caches it after a successful retry", async () => {
  await using github = startGitHubMock();
  await using project = await createNextProductionProject(github.origin);
  await project.build();

  expect(github.requests).toEqual(catalogRequests);
  expect(await project.expireHomePage()).toBe(3600);
  github.failSecondPage();

  await using server = project.start();
  const homeUrl = await server.waitForUrl();
  const stalePage = await fetch(homeUrl);
  const previousHtml = await stalePage.text();

  expect(stalePage.status).toBe(200);
  expect(stalePage.headers.get("x-nextjs-cache")).toBe("STALE");
  expect(repositoryNames(previousHtml)).toEqual([
    "newer-repo",
    "older-repo",
    "undated-repo",
  ]);

  await server.waitForError("Could not load the GitHub catalog.");
  expect(github.requests).toEqual([...catalogRequests, ...catalogRequests]);

  github.recoverWithUpdatedRepositories();
  const pageAfterFailure = await fetch(homeUrl);
  expect(pageAfterFailure.status).toBe(200);
  expect(await pageAfterFailure.text()).toBe(previousHtml);

  const updatedNames = [
    "updated-newer-repo",
    "updated-older-repo",
    "undated-repo",
  ];
  await expect
    .poll(
      async () => {
        const page = await fetch(homeUrl);
        return {
          status: page.status,
          names: repositoryNames(await page.text()),
        };
      },
      { interval: 50, timeout: 10_000 },
    )
    .toEqual({ status: 200, names: updatedNames });
  expect(github.requests).toEqual([
    ...catalogRequests,
    ...catalogRequests,
    ...catalogRequests,
  ]);

  const cachedPage = await fetch(homeUrl);
  expect(cachedPage.status).toBe(200);
  expect(cachedPage.headers.get("x-nextjs-cache")).toBe("HIT");
  expect(repositoryNames(await cachedPage.text())).toEqual(updatedNames);
  expect(github.requests).toHaveLength(3 * catalogRequests.length);
}, 120_000);

function repositoryNames(html: string) {
  return Array.from(html.matchAll(/>([a-z-]+-repo)</g), ([, name]) => name);
}

function startGitHubMock() {
  const requests: string[] = [];
  let firstPageName = "older-repo";
  let secondPageName: string | undefined = "newer-repo";

  const api = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request, server) {
      const url = new URL(request.url);
      requests.push(url.pathname + url.search);
      if (url.pathname === profilePath) {
        return Response.json({ login, html_url: ownerUrl });
      }
      if (url.pathname !== repositoriesPath) {
        return new Response(null, { status: 404 });
      }

      if (url.searchParams.get("page") === "2") {
        return secondPageName === undefined
          ? Response.json({ message: "Page failed" }, { status: 503 })
          : Response.json([
              repository(2, secondPageName, "2026-12-20T00:00:00Z"),
            ]);
      }

      const nextPage = new URL(url.pathname + url.search, server.url);
      nextPage.searchParams.set("page", "2");
      return Response.json(
        [
          repository(3, "undated-repo", null),
          repository(1, firstPageName, "2026-12-01T00:00:00Z"),
        ],
        { headers: { link: `<${nextPage.href}>; rel="next"` } },
      );
    },
  });

  return {
    origin: api.url.origin,
    requests,
    failSecondPage() {
      firstPageName = "partial-update-repo";
      secondPageName = undefined;
    },
    recoverWithUpdatedRepositories() {
      firstPageName = "updated-older-repo";
      secondPageName = "updated-newer-repo";
    },
    [Symbol.asyncDispose]: () => api.stop(true),
  };
}

function repository(id: number, name: string, updatedAt: string | null) {
  return {
    id,
    name,
    full_name: `${login}/${name}`,
    html_url: `${ownerUrl}/${name}`,
    private: false,
    fork: false,
    updated_at: updatedAt,
    stargazers_count: 0,
    forks_count: 0,
    default_branch: "main",
  };
}
