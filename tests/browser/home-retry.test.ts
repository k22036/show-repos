import { expect, test } from "bun:test";

import { chromium } from "playwright";

import { DEFAULT_CATALOG_OWNER } from "@/libs/catalog/defaults";

import { createNextProductionProject } from "../fixtures/next-production";

test.skipIf(process.env.SHOW_REPOS_BROWSER_TEST !== "1")(
  "Try again reloads the catalog after GitHub recovers",
  async () => {
    const { login, url } = DEFAULT_CATALOG_OWNER;
    const userPath = `/users/${login}`;
    const reposPath = `${userPath}/repos`;
    const repository = "recovered-repo";
    const requests: string[] = [];
    let githubAvailable = false;
    using github = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch(request) {
        const { pathname } = new URL(request.url);
        requests.push(pathname);
        if (pathname === userPath) {
          return githubAvailable
            ? Response.json({ login, html_url: url })
            : Response.json(
                { message: "Service unavailable" },
                { status: 503 },
              );
        }
        if (pathname === reposPath) {
          return Response.json([
            {
              id: 1,
              name: repository,
              full_name: `${login}/${repository}`,
              html_url: `${url}/${repository}`,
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

    await using browser = await chromium.launch();
    await using project = await createNextProductionProject(github.url.origin, {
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
    expect(requests).toEqual([userPath]);

    githubAvailable = true;
    await page.getByRole("button", { name: "Try again" }).click();

    await page.getByRole("link", { name: repository, exact: true }).waitFor();
    await error.waitFor({ state: "hidden" });
    expect(requests).toEqual([userPath, userPath, reposPath]);
  },
  120_000,
);
