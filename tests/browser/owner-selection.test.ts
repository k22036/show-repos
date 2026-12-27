import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
} from "bun:test";

import { type Browser, chromium, type Page } from "playwright";

import { createNextProductionProject } from "../fixtures/next-production";
import { CatalogPage } from "./CatalogPage";

describe.skipIf(process.env.SHOW_REPOS_BROWSER_TEST !== "1")(
  "owner selection",
  () => {
    let github: ReturnType<typeof startGitHubMock>;
    let project:
      Awaited<ReturnType<typeof createNextProductionProject>> | undefined;
    let server: ReturnType<NonNullable<typeof project>["start"]> | undefined;
    let browser: Browser | undefined;
    let page: Page;
    let catalog: CatalogPage;
    let base: string;

    beforeAll(async () => {
      github = startGitHubMock();
      project = await createNextProductionProject(github.origin);
      await project.build();
      server = project.start();
      base = await server.waitForUrl();
      browser = await chromium.launch();
    }, 120_000);

    afterAll(async () => {
      await browser?.close();
      await server?.[Symbol.asyncDispose]();
      await project?.[Symbol.asyncDispose]();
      await github?.stop();
    });

    beforeEach(async () => {
      if (!browser) throw new Error("Browser was not started.");
      page = await browser.newPage();
      catalog = new CatalogPage(page);
    });

    afterEach(async () => {
      await page?.close();
    });

    test("switches owners and restores URL filters through browser history", async () => {
      await page.goto(`${base}/?q=k22036`);
      await catalog.repository("k22036-repo").waitFor();
      await catalog.selectOwner("other");
      await catalog.repository("other-repo").waitFor();
      expect(new URL(page.url()).search).toBe("?user=other");
      expect(await catalog.portfolioLink.count()).toBe(0);
      await page.goBack();
      await catalog.repository("k22036-repo").waitFor();
      expect(new URL(page.url()).searchParams.get("q")).toBe("k22036");
      await page.goForward();
      await catalog.repository("other-repo").waitFor();
    });

    test("only offers a return link when viewing another user", async () => {
      const { returnLink } = catalog;
      await page.goto(base);
      await catalog.repository("k22036-repo").waitFor();
      expect(await returnLink.count()).toBe(0);

      const beforeDefaultSelection = github.requests.length;
      await catalog.selectOwner(" K22036 ");
      await catalog.repository("k22036-repo").waitFor();
      expect(new URL(page.url()).searchParams.get("user")).toBe(" K22036 ");
      expect(await returnLink.count()).toBe(0);
      expect(github.requests).toHaveLength(beforeDefaultSelection);

      await catalog.selectOwner("other");
      await catalog.repository("other-repo").waitFor();
      await returnLink.waitFor();
      await catalog.returnToDefaultOwner();
      await catalog.repository("k22036-repo").waitFor();
      expect(await returnLink.count()).toBe(0);
    });

    test("reuses another user's catalog across browser contexts", async () => {
      if (!browser) throw new Error("Browser was not started.");
      const login = "cache-owner";
      const ownerUrl = `${base}/?user=${login}`;
      const repositoryName = `${login}-repo`;
      const profilePath = `/users/${login}`;
      const expectedRequests = [profilePath, `${profilePath}/repos`];
      const ownerRequests = () =>
        github.requests.filter((path) => expectedRequests.includes(path));

      await page.goto(ownerUrl);
      await catalog.repository(repositoryName).waitFor();
      expect(ownerRequests()).toEqual(expectedRequests);

      await using revisitPage = await browser.newPage();
      await revisitPage.goto(ownerUrl);
      await new CatalogPage(revisitPage).repository(repositoryName).waitFor();
      expect(ownerRequests()).toEqual(expectedRequests);
    });

    test("does not request GitHub while typing or for an invalid login", async () => {
      await page.goto(base);
      await catalog.repository("k22036-repo").waitFor();
      const beforeTyping = github.requests.length;
      await catalog.ownerInput.fill("other");
      expect(github.requests).toHaveLength(beforeTyping);

      await page.goto(`${base}/?user=invalid%2Fname`);
      await catalog.error.getByText("Enter a valid GitHub username.").waitFor();
      expect(github.requests).toHaveLength(beforeTyping);
    });

    test("shows the empty username message after submitting a blank form", async () => {
      await page.goto(base);
      await catalog.repository("k22036-repo").waitFor();
      const beforeSubmit = github.requests.length;

      await catalog.selectOwner("");
      await catalog.error
        .getByText("Enter a GitHub username.", { exact: true })
        .waitFor();
      expect(github.requests).toHaveLength(beforeSubmit);

      await catalog.returnToDefaultOwner();
      await catalog.repository("k22036-repo").waitFor();
    });

    test.each([
      {
        name: "an empty username",
        login: "",
        message: "Enter a GitHub username.",
      },
      {
        name: "a missing user",
        login: "missing",
        message: "GitHub user not found. Check the username and try again.",
      },
      {
        name: "a rate limit",
        login: "limited",
        message: "GitHub API rate limit exceeded. Please try again later.",
      },
    ])(
      "displays $name and offers a return to the default user",
      async ({ login, message }) => {
        await page.goto(`${base}/?user=${login}`);
        await catalog.error.getByText(message, { exact: true }).waitFor();
        await catalog.returnToDefaultOwner();
        await catalog.repository("k22036-repo").waitFor();
      },
    );

    test("displays an empty public repository list", async () => {
      await page.goto(`${base}/?user=empty`);
      await page
        .getByRole("heading", { name: "No public repositories" })
        .waitFor();
      await page
        .getByText("@empty has no public repositories on GitHub.", {
          exact: true,
        })
        .waitFor();
    });
  },
);

function startGitHubMock() {
  const requests: string[] = [];
  const api = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      const path = new URL(request.url).pathname;
      requests.push(path);
      const match = /^\/users\/([^/]+)(\/repos)?$/.exec(path);
      if (!match) return new Response(null, { status: 404 });
      const [, login, repos] = match;
      if (login === "missing")
        return Response.json({ message: "Not Found" }, { status: 404 });
      if (login === "limited")
        return Response.json(
          { message: "rate limit exceeded" },
          { status: 403, headers: { "x-ratelimit-remaining": "0" } },
        );
      const profile = `https://github.com/${login}`;
      if (!repos) return Response.json({ login, html_url: profile });
      if (login === "empty") return Response.json([]);
      return Response.json([
        {
          id: 1,
          name: `${login}-repo`,
          full_name: `${login}/${login}-repo`,
          html_url: `${profile}/repo`,
          private: false,
          fork: false,
          updated_at: "2026-12-20T00:00:00Z",
        },
      ]);
    },
  });
  return { origin: api.url.origin, requests, stop: () => api.stop(true) };
}
