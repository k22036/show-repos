import { afterAll, beforeAll, describe, expect, test } from "bun:test";

import { type Browser, chromium, type Page } from "playwright";

import { DEFAULT_CATALOG_OWNER } from "@/libs/catalog/defaults";

import { createNextProductionProject } from "../fixtures/next-production";
import {
  alternateReadmeOwner,
  sharedReadmeRepository,
  startReadmeGitHubMock,
  typescriptExample,
  unknownLanguageExample,
} from "../fixtures/readme-github";
import { startReadmeRequestObserver } from "../fixtures/readme-request-observer";
import { CatalogPage } from "./CatalogPage";

const { login, url: ownerUrl } = DEFAULT_CATALOG_OWNER;
const guideRootUrl = `${ownerUrl}/guide-ready/blob/release/v2`;
const guideDirectoryUrl = `${guideRootUrl}/.github`;

describe.skipIf(process.env.SHOW_REPOS_BROWSER_TEST !== "1")(
  "README preview",
  () => {
    let github: ReturnType<typeof startReadmeGitHubMock>;
    let project: Awaited<ReturnType<typeof createNextProductionProject>>;
    let server: ReturnType<typeof project.start>;
    let readmeObserver: ReturnType<typeof startReadmeRequestObserver>;
    let browser: Browser;
    let base: string;

    beforeAll(async () => {
      github = startReadmeGitHubMock();
      project = await createNextProductionProject(github.origin, {
        githubToken: "catalog-test-token",
      });
      await project.build();
      server = project.start();
      readmeObserver = startReadmeRequestObserver(await server.waitForUrl());
      base = readmeObserver.origin;
      browser = await chromium.launch();
    }, 120_000);

    afterAll(async () => {
      await browser?.close();
      await readmeObserver?.stop();
      await server?.[Symbol.asyncDispose]();
      await project?.[Symbol.asyncDispose]();
      await github?.stop();
    });

    test("requests only selected READMEs and keeps the current selection when requests overlap", async () => {
      const slowRepository = "guide-slow";
      const nextRepository = "guide-switch";
      await using context = await browser.newContext({
        viewport: { width: 1280, height: 720 },
      });
      const page = await context.newPage();
      const catalog = new CatalogPage(page);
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

    test("opens beside the repository list and restores focus and filters on Escape", async () => {
      const repository = "guide-ready";
      await using context = await browser.newContext({
        viewport: { width: 1280, height: 720 },
      });
      const page = await context.newPage();
      const catalog = new CatalogPage(page);
      const pane = catalog.readmePane(repository);
      const trigger = catalog.previewButton(repository);
      const search = catalog.searchInput;
      await page.goto(`${base}/?q=guide`);
      await catalog.repository("outside-filter").waitFor({ state: "hidden" });
      await expect.poll(() => search.inputValue()).toBe("guide");

      await catalog.openReadme(repository);
      await catalog.readmeHeading(repository, "Setup guide").waitFor();
      expect(await catalog.repository(repository).isVisible()).toBe(true);
      const paneBounds = await pane.boundingBox();
      const listBounds = await catalog.repositoryResults.boundingBox();
      if (!listBounds || !paneBounds) throw new Error("Expected both panes.");
      expect(paneBounds.x).toBeGreaterThan(listBounds.x + listBounds.width);
      expect(await trigger.getAttribute("aria-expanded")).toBe("true");

      await search.focus();
      await search.press("Escape");
      await pane.waitFor({ state: "hidden" });
      expect(await search.inputValue()).toBe("guide");
      expect(new URL(page.url()).searchParams.get("q")).toBe("guide");
      expect(await catalog.isPreviewButtonFocused(repository)).toBe(true);
    });

    test.each([true, false])(
      "restores focus after filtering out the invoking row (row returned: %s)",
      async (rowReturned) => {
        const repository = "guide-ready";
        await using context = await browser.newContext({
          viewport: { width: 1280, height: 720 },
        });
        const page = await context.newPage();
        const catalog = new CatalogPage(page);
        const trigger = catalog.previewButton(repository);
        await page.goto(base);
        await catalog.openReadme(repository);
        await catalog.readmePane(repository).waitFor();

        const filter = "outside-filter";
        await catalog.searchInput.fill(filter);
        await trigger.waitFor({ state: "detached" });
        if (rowReturned) {
          await catalog.searchInput.fill("");
          await trigger.waitFor();
        }

        await catalog.searchInput.press("Escape");
        await catalog.readmePane(repository).waitFor({ state: "hidden" });
        expect(await catalog.searchInput.inputValue()).toBe(
          rowReturned ? "" : filter,
        );
        if (rowReturned) {
          expect(await catalog.isPreviewButtonFocused(repository)).toBe(true);
        } else {
          expect(
            await catalog.repositoryResults.evaluate(
              (results) => results === document.activeElement,
            ),
          ).toBe(true);
        }
      },
    );

    test("renders GitHub Markdown with safe links and excludes embedded HTML", async () => {
      await using context = await browser.newContext();
      const page = await context.newPage();
      const catalog = new CatalogPage(page);
      await page.goto(base);
      await catalog.openReadme("guide-ready");
      const pane = catalog.readmePane("guide-ready");
      await pane
        .getByRole("heading", { name: "Setup guide", level: 3 })
        .waitFor();

      const table = pane.getByRole("table");
      expect(
        await table
          .getByRole("cell", { name: "Install dependencies" })
          .isVisible(),
      ).toBe(true);
      expect(await pane.getByRole("checkbox").isChecked()).toBe(true);
      expect(await pane.getByRole("checkbox").isDisabled()).toBe(true);
      expect(
        await pane.getByText("Run this from the project root.").isVisible(),
      ).toBe(true);

      expect(
        await pane
          .getByRole("link", { name: "View README on GitHub" })
          .getAttribute("href"),
      ).toBe(`${guideDirectoryUrl}/README.md`);
      expect(
        await pane
          .getByRole("link", { name: "Installation" })
          .getAttribute("href"),
      ).toBe(`${guideDirectoryUrl}/docs/install.md`);
      expect(
        await pane
          .getByRole("link", { name: "Repository license" })
          .getAttribute("href"),
      ).toBe(`${guideRootUrl}/LICENSE`);
      expect(
        await pane
          .getByRole("link", { name: "External documentation" })
          .getAttribute("href"),
      ).toBe("https://example.com/docs");
      expect(
        await pane
          .getByRole("link", { name: "Project diagram" })
          .getAttribute("href"),
      ).toBe(`${guideDirectoryUrl}/docs/diagram.png`);
      const badge = pane.getByRole("link", { name: "Build status" });
      expect(await badge.getAttribute("href")).toBe(
        "https://example.com/build",
      );
      expect(await badge.getByRole("link").count()).toBe(0);
      for (const name of ["Unsupported link", "Email the maintainer"]) {
        expect(await pane.getByText(name).isVisible()).toBe(true);
        expect(await pane.getByRole("link", { name }).count()).toBe(0);
      }
      expect(await pane.locator("script, img").count()).toBe(0);
      expect(
        await pane.getByText(/hidden (script|block|inline) text/i).count(),
      ).toBe(0);
    });

    test("follows a footnote inside the README preview", async () => {
      const repository = "guide-ready";
      await using context = await browser.newContext();
      const page = await context.newPage();
      const catalog = new CatalogPage(page);
      await page.goto(base);
      await catalog.openReadme(repository);
      const pane = catalog.readmePane(repository);

      await pane.getByRole("link", { name: "Setup", exact: true }).click();
      expect(await pane.locator(":focus").textContent()).toBe(
        "setup: Run this from the project root.",
      );
      expect(context.pages()).toHaveLength(1);
      expect(new URL(page.url()).hash).toBe("");
    });

    test("closes the preview on owner change and loads the new owner's README for the same repository name", async () => {
      const repository = sharedReadmeRepository;
      const defaultFullName = `${login}/${repository}`;
      const alternateFullName = `${alternateReadmeOwner}/${repository}`;
      const apiRequestsBefore = readmeObserver.repositories.length;
      const githubRequestsBefore = github.readmeRequests.length;
      await using context = await browser.newContext({
        viewport: { width: 1280, height: 720 },
      });
      const page = await context.newPage();
      const catalog = new CatalogPage(page);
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
      const repository = "guide-cache";
      const fullName = `${login}/${repository}`;
      const apiRequestsBefore = readmeObserver.repositories.length;
      const githubRequestsBefore = github.readmeRequests.length;
      const apiRequests = () =>
        readmeObserver.repositories.slice(apiRequestsBefore);
      const githubRequests = () =>
        github.readmeRequests.slice(githubRequestsBefore);
      const expectedGitHubRequests = [{ fullName, authorization: null }];
      await using context = await browser.newContext();
      const page = await context.newPage();
      const catalog = new CatalogPage(page);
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

    test("highlights TypeScript with readable contrast and preserves the source text", async () => {
      const repository = "guide-ready";
      await using context = await browser.newContext();
      const page = await context.newPage();
      const catalog = new CatalogPage(page);
      const pane = catalog.readmePane(repository);
      await page.goto(base);
      await catalog.openReadme(repository);

      const typescript = pane.locator("pre > code.language-TS");
      await typescript.locator("span").first().waitFor();
      const { background, colors } = await typescript.evaluate((code) => ({
        background: getComputedStyle(code.parentElement ?? code)
          .backgroundColor,
        colors: Array.from(
          code.querySelectorAll("span"),
          (token) => getComputedStyle(token).color,
        ),
      }));
      const distinctColors = new Set(colors);
      expect(distinctColors.size).toBeGreaterThan(1);
      for (const foreground of distinctColors) {
        expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(7);
      }
      expect(await typescript.textContent()).toBe(typescriptExample);
      expect(await typescript.locator("script").count()).toBe(0);
    });

    test("renders code as plain text when the fence has an unsupported or missing language", async () => {
      const repository = "guide-ready";
      await using context = await browser.newContext();
      const page = await context.newPage();
      const catalog = new CatalogPage(page);
      const pane = catalog.readmePane(repository);
      await page.goto(base);
      await catalog.openReadme(repository);

      const unknown = pane.locator("pre > code.language-unknown");
      expect(await unknown.textContent()).toBe(unknownLanguageExample);
      expect(await unknown.locator("span").count()).toBe(0);
      const plain = pane
        .locator("pre > code")
        .filter({ hasText: "code without a language" });
      expect(await plain.textContent()).toBe("code without a language");
      expect(await plain.locator("span").count()).toBe(0);
    });

    test("keeps long code inside the full-width mobile view and restores scroll and focus", async () => {
      const repository = "guide-ready";
      await using context = await browser.newContext({
        viewport: { width: 390, height: 700 },
        isMobile: true,
        hasTouch: true,
      });
      const page = await context.newPage();
      const catalog = new CatalogPage(page);
      const trigger = catalog.previewButton(repository);
      const dialog = catalog.readmeDialog(repository);
      await page.goto(`${base}/?q=guide`);
      await trigger.scrollIntoViewIfNeeded();
      const beforeScroll = await page.evaluate(() => window.scrollY);
      expect(beforeScroll).toBeGreaterThan(0);

      await catalog.openReadme(repository);
      await catalog.readmeHeading(repository, "Setup guide").waitFor();
      expect(await dialog.boundingBox()).toMatchObject({
        x: 0,
        y: 0,
        width: 390,
        height: 700,
      });
      const code = await dialog
        .locator("pre:has(> .language-text)")
        .evaluate((block) => ({
          width: block.clientWidth,
          scrollWidth: block.scrollWidth,
        }));
      expect(code.width).toBeLessThan(390);
      expect(code.scrollWidth).toBeGreaterThan(code.width);

      await catalog.closeReadme();
      await dialog.waitFor({ state: "hidden" });
      expect(await page.evaluate(() => window.scrollY)).toBe(beforeScroll);
      expect(await catalog.isPreviewButtonFocused(repository)).toBe(true);
      expect(new URL(page.url()).searchParams.get("q")).toBe("guide");

      await catalog.openReadme(repository);
      await dialog.waitFor();
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      expect(await page.evaluate(() => window.scrollY)).toBe(beforeScroll);
      expect(await catalog.isPreviewButtonFocused(repository)).toBe(true);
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
        const fullName = `${login}/${repository}`;
        const apiRequestsBefore = readmeObserver.repositories.length;
        const githubRequestsBefore = github.readmeRequests.length;
        const githubRequest = { fullName, authorization: null };
        await using context = await browser.newContext();
        const page = await context.newPage();
        const catalog = new CatalogPage(page);
        const pane = catalog.readmePane(repository);
        const messageSource = isAlert ? pane.getByRole("alert") : pane;
        await page.goto(base);

        const firstResponse = await openReadmeAndWaitForResponse(
          page,
          catalog,
          repository,
        );
        expect(firstResponse.status()).toBe(status);
        expect(await firstResponse.headerValue("cache-control")).toBe(
          "no-store",
        );
        await messageSource.getByText(message).waitFor();
        expect(readmeObserver.repositories.slice(apiRequestsBefore)).toEqual([
          fullName,
        ]);
        expect(github.readmeRequests.slice(githubRequestsBefore)).toEqual([
          githubRequest,
        ]);

        await catalog.closeReadme();
        await pane.waitFor({ state: "hidden" });
        const reopenedResponse = await openReadmeAndWaitForResponse(
          page,
          catalog,
          repository,
        );
        expect(reopenedResponse.status()).toBe(status);
        expect(await reopenedResponse.headerValue("cache-control")).toBe(
          "no-store",
        );
        await messageSource.getByText(message).waitFor();
        expect(readmeObserver.repositories.slice(apiRequestsBefore)).toEqual([
          fullName,
          fullName,
        ]);
        expect(github.readmeRequests.slice(githubRequestsBefore)).toEqual(
          Array.from(
            { length: githubRequestsAfterReopening },
            () => githubRequest,
          ),
        );
      },
    );

    test("hides a private repository and requests its README without credentials", async () => {
      await using context = await browser.newContext();
      const page = await context.newPage();
      const catalog = new CatalogPage(page);
      await page.goto(base);
      expect(await catalog.repository("guide-private").count()).toBe(0);
      const response = await context.request.get(`${base}/api/readme`, {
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

function relativeLuminance(rgbColor: string) {
  const [red, green, blue] = (rgbColor.match(/[\d.]+/g) ?? []).map((value) => {
    const channel = Number(value) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(foreground: string, background: string) {
  const text = relativeLuminance(foreground);
  const surface = relativeLuminance(background);
  return (Math.max(text, surface) + 0.05) / (Math.min(text, surface) + 0.05);
}
