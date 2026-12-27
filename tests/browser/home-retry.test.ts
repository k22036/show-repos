import { expect, test } from "bun:test";

import { chromium } from "playwright";

import { DEFAULT_CATALOG_OWNER } from "@/libs/catalog/defaults";

import { createNextProductionProject } from "../fixtures/next-production";

const profilePath = `/users/${DEFAULT_CATALOG_OWNER.login}`;
const repositoriesPath = `${profilePath}/repos`;

test.skipIf(process.env.SHOW_REPOS_BROWSER_TEST !== "1")(
  "Try again reloads the catalog after GitHub recovers",
  async () => {
    const repositoryName = "recovered-repo";
    await using github = startGitHubMock(repositoryName);
    await using browser = await chromium.launch();
    await using project = await createNextProductionProject(github.origin, {
      renderHomeOnRequest: true,
    });
    await project.build();
    await using server = project.start();
    const page = await browser.newPage();
    page.setDefaultTimeout(10_000);
    await page.goto(await server.waitForUrl());

    const error = page.getByRole("alert").filter({
      hasText: "Could not load repositories",
    });
    await error.waitFor();
    expect(github.requests).toEqual([profilePath]);

    github.recover();
    await page.getByRole("button", { name: "Try again" }).click();

    await page
      .getByRole("link", { name: repositoryName, exact: true })
      .waitFor();
    await error.waitFor({ state: "hidden" });
    expect(github.requests).toEqual([
      profilePath,
      profilePath,
      repositoriesPath,
    ]);
  },
  120_000,
);

function startGitHubMock(repositoryName: string) {
  const { login, url } = DEFAULT_CATALOG_OWNER;
  const requests: string[] = [];
  let available = false;
  const api = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      const { pathname } = new URL(request.url);
      requests.push(pathname);
      if (pathname === profilePath) {
        return available
          ? Response.json({ login, html_url: url })
          : Response.json({ message: "Service unavailable" }, { status: 503 });
      }
      if (pathname === repositoriesPath) {
        return Response.json([
          {
            id: 1,
            name: repositoryName,
            full_name: `${login}/${repositoryName}`,
            html_url: `${url}/${repositoryName}`,
            private: false,
            fork: false,
            updated_at: "2026-12-20T00:00:00Z",
            stargazers_count: 0,
            forks_count: 0,
            default_branch: "main",
          },
        ]);
      }
      return new Response(null, { status: 404 });
    },
  });

  return {
    origin: api.url.origin,
    requests,
    recover() {
      available = true;
    },
    [Symbol.asyncDispose]: () => api.stop(true),
  };
}
