import { describe, expect, test } from "bun:test";

import type { Page } from "playwright";

import { DEFAULT_CATALOG_OWNER } from "@/libs/catalog/defaults";

import {
  alternateReadmeOwner,
  sharedReadmeRepository,
} from "../fixtures/readme-github";
import { CatalogPage } from "./CatalogPage";
import { setupDesktopPage, setupReadmeBrowser } from "./readme-browser";

const { login } = DEFAULT_CATALOG_OWNER;

describe.skipIf(process.env.SHOW_REPOS_BROWSER_TEST !== "1")(
  "README requests",
  () => {
    const desktop = setupDesktopPage(setupReadmeBrowser());

    test("requests only selected READMEs and keeps the current selection when requests overlap", async () => {
      const slowRepository = "guide-slow";
      const nextRepository = "guide-switch";
      const { base, page, catalog, github, readmeObserver } = desktop();
      const apiRequestsBefore = readmeObserver.repositories.length;
      const githubRequestsBefore = github.readmeRequests.length;
      await page.goto(base);
      await catalog.searchInput.fill("guide");
      await expect
        .poll(() => new URL(page.url()).searchParams.get("q"))
        .toBe("guide");
      await catalog.repository("outside-filter").waitFor({ state: "hidden" });
      expect(readmeObserver.repositories).toHaveLength(apiRequestsBefore);
      expect(github.readmeRequests).toHaveLength(githubRequestsBefore);

      try {
        await catalog.openReadme(slowRepository);
        const slowPane = catalog.readmePane(slowRepository);
        await slowPane.getByText("Loading README…").waitFor();
        await github.slowRequested;

        await Promise.all([
          page.waitForEvent("requestfailed", {
            predicate: (request) =>
              isReadmeRequest(request.url(), slowRepository),
          }),
          catalog.openReadme(nextRepository),
        ]);
        const pane = catalog.readmePane(nextRepository);
        await catalog.readmeHeading(nextRepository, "Setup guide").waitFor();
        github.releaseSlow();
        await github.slowResponded;
        await slowPane.waitFor({ state: "hidden" });
        expect(await pane.getByText("Outdated README").count()).toBe(0);
        expect(readmeObserver.repositories.slice(apiRequestsBefore)).toEqual([
          `${login}/${slowRepository}`,
          `${login}/${nextRepository}`,
        ]);
        expect(github.readmeRequests.slice(githubRequestsBefore)).toEqual([
          { fullName: `${login}/${slowRepository}`, authorization: null },
          { fullName: `${login}/${nextRepository}`, authorization: null },
        ]);
      } finally {
        github.releaseSlow();
      }
    }, 20_000);

    test("closes the preview on owner change and loads the new owner's README for the same repository name", async () => {
      const { base, page, catalog, github, readmeObserver } = desktop();
      const repository = sharedReadmeRepository;
      const defaultFullName = `${login}/${repository}`;
      const alternateFullName = `${alternateReadmeOwner}/${repository}`;
      const apiRequestsBefore = readmeObserver.repositories.length;
      const githubRequestsBefore = github.readmeRequests.length;
      const pane = catalog.readmePane(repository);
      const guide = pane.getByRole("heading", { name: /owner's guide/ });
      await page.goto(base);
      await catalog.openReadme(repository);
      expect(await guide.textContent()).toBe("Default owner's guide");

      await catalog.selectOwner(alternateReadmeOwner);
      await expect
        .poll(() => catalog.repository(repository).getAttribute("href"))
        .toBe(`https://github.com/${alternateFullName}`);
      await pane.waitFor({ state: "hidden" });

      await catalog.openReadme(repository);
      expect(await guide.textContent()).toBe("Alternate owner's guide");
      expect(readmeObserver.repositories.slice(apiRequestsBefore)).toEqual([
        defaultFullName,
        alternateFullName,
      ]);
      expect(github.readmeRequests.slice(githubRequestsBefore)).toEqual([
        { fullName: defaultFullName, authorization: null },
        { fullName: alternateFullName, authorization: null },
      ]);
    });

    test("reuses a successful README in the browser, then at the server for a fresh context", async () => {
      const { base, page, catalog, browser, github, readmeObserver } =
        desktop();
      const repository = "guide-cache";
      const fullName = `${login}/${repository}`;
      const apiRequestsBefore = readmeObserver.repositories.length;
      const githubRequestsBefore = github.readmeRequests.length;
      const apiRequests = () =>
        readmeObserver.repositories.slice(apiRequestsBefore);
      const githubRequests = () =>
        github.readmeRequests.slice(githubRequestsBefore);
      const expectedGitHubRequests = [{ fullName, authorization: null }];
      const heading = catalog.readmeHeading(repository, "Setup guide");
      await page.goto(base);

      const initialResponse = await openReadmeAndWaitForResponse(
        page,
        catalog,
        repository,
      );
      await heading.waitFor();
      expect(await initialResponse.headerValue("cache-control")).toBe(
        "public, max-age=60",
      );
      expect(await initialResponse.headerValue("cdn-cache-control")).toBe(
        "public, max-age=60, stale-while-revalidate=30, stale-if-error=30",
      );
      expect(apiRequests()).toEqual([fullName]);
      expect(githubRequests()).toEqual(expectedGitHubRequests);

      await catalog.closeReadme();
      await heading.waitFor({ state: "hidden" });
      await catalog.openReadme(repository);
      await heading.waitFor();
      expect(apiRequests()).toEqual([fullName]);
      expect(githubRequests()).toEqual(expectedGitHubRequests);

      await using freshContext = await browser.newContext();
      const freshPage = await freshContext.newPage();
      const freshCatalog = new CatalogPage(freshPage);
      await freshPage.goto(base);
      await freshCatalog.openReadme(repository);
      await freshCatalog.readmeHeading(repository, "Setup guide").waitFor();
      expect(apiRequests()).toEqual([fullName, fullName]);
      expect(githubRequests()).toEqual(expectedGitHubRequests);
    });

    test.each([
      {
        name: "a missing README",
        repository: "guide-missing",
        status: 404,
        message: "This repository has no available README.",
        isAlert: false,
        githubRequestsAfterReopening: 1,
      },
      {
        name: "a GitHub failure",
        repository: "guide-error",
        status: 502,
        message: "Could not load this README.",
        isAlert: true,
        githubRequestsAfterReopening: 2,
      },
    ])(
      "bypasses the browser cache for $name on reopen",
      async ({
        repository,
        status,
        message,
        isAlert,
        githubRequestsAfterReopening,
      }) => {
        const { base, page, catalog, github, readmeObserver } = desktop();
        const fullName = `${login}/${repository}`;
        const apiRequestsBefore = readmeObserver.repositories.length;
        const githubRequestsBefore = github.readmeRequests.length;
        const githubRequest = { fullName, authorization: null };
        const pane = catalog.readmePane(repository);
        const messageSource = isAlert ? pane.getByRole("alert") : pane;
        await page.goto(base);

        async function openAndVerifyReadme(expected: {
          apiCalls: number;
          githubCalls: number;
        }) {
          const response = await openReadmeAndWaitForResponse(
            page,
            catalog,
            repository,
          );
          expect(response.status()).toBe(status);
          expect(await response.headerValue("cache-control")).toBe("no-store");
          await messageSource.getByText(message).waitFor();
          expect(readmeObserver.repositories.slice(apiRequestsBefore)).toEqual(
            Array.from({ length: expected.apiCalls }, () => fullName),
          );
          expect(github.readmeRequests.slice(githubRequestsBefore)).toEqual(
            Array.from({ length: expected.githubCalls }, () => githubRequest),
          );
        }

        await openAndVerifyReadme({ apiCalls: 1, githubCalls: 1 });
        await catalog.closeReadme();
        await pane.waitFor({ state: "hidden" });
        await openAndVerifyReadme({
          apiCalls: 2,
          githubCalls: githubRequestsAfterReopening,
        });
      },
    );

    test("hides a private repository and requests its README without credentials", async () => {
      const { base, page, catalog, github } = desktop();
      await page.goto(base);
      expect(await catalog.repository("guide-private").count()).toBe(0);
      const response = await page.request.get(`${base}/api/readme`, {
        params: { repository: `${login}/guide-private` },
      });
      expect(response.status()).toBe(404);
      expect(github.readmeRequests.at(-1)).toEqual({
        fullName: `${login}/guide-private`,
        authorization: null,
      });
    });
  },
);

async function openReadmeAndWaitForResponse(
  page: Page,
  catalog: CatalogPage,
  repository: string,
) {
  const [response] = await Promise.all([
    page.waitForResponse((candidate) =>
      isReadmeRequest(candidate.url(), repository),
    ),
    catalog.openReadme(repository),
  ]);
  return response;
}

function isReadmeRequest(requestUrl: string, repository: string) {
  const url = new URL(requestUrl);
  return (
    url.pathname === "/api/readme" &&
    url.searchParams.get("repository") === `${login}/${repository}`
  );
}
