import { describe, expect, test } from "bun:test";

import { DEFAULT_CATALOG_OWNER } from "@/libs/catalog/defaults";

import {
  typescriptExample,
  unknownLanguageExample,
} from "../fixtures/readme-github";
import { CatalogPage } from "./CatalogPage";
import { setupDesktopPage, setupReadmeBrowser } from "./readme-browser";

const guideRootUrl = `${DEFAULT_CATALOG_OWNER.url}/guide-ready/blob/release/v2`;
const guideDirectoryUrl = `${guideRootUrl}/.github`;

describe.skipIf(process.env.SHOW_REPOS_BROWSER_TEST !== "1")(
  "README preview",
  () => {
    const readme = setupReadmeBrowser();

    describe("desktop", () => {
      const desktop = setupDesktopPage(readme);

      test("opens beside the repository list and restores focus and filters on Escape", async () => {
        const repository = "guide-ready";
        const { base, page, catalog } = desktop();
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
          const { base, page, catalog } = desktop();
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
        const { base, page, catalog } = desktop();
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

        const expectedLinks = [
          ["View README on GitHub", `${guideDirectoryUrl}/README.md`],
          ["Installation", `${guideDirectoryUrl}/docs/install.md`],
          ["Repository license", `${guideRootUrl}/LICENSE`],
          ["External documentation", "https://example.com/docs"],
          ["Project diagram", `${guideDirectoryUrl}/docs/diagram.png`],
          ["Build status", "https://example.com/build"],
        ];
        for (const [name, expectedHref] of expectedLinks) {
          const link = pane.getByRole("link", { name });
          expect(await link.getAttribute("href"), name).toBe(expectedHref);
        }
        const badge = pane.getByRole("link", { name: "Build status" });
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
        const { base, page, catalog } = desktop();
        await page.goto(base);
        await catalog.openReadme(repository);
        const pane = catalog.readmePane(repository);

        await pane.getByRole("link", { name: "Setup", exact: true }).click();
        expect(await pane.locator(":focus").textContent()).toBe(
          "setup: Run this from the project root.",
        );
        expect(page.context().pages()).toHaveLength(1);
        expect(new URL(page.url()).hash).toBe("");
      });

      test("highlights TypeScript with readable contrast and preserves the source text", async () => {
        const repository = "guide-ready";
        const { base, page, catalog } = desktop();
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
          expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(
            7,
          );
        }
        expect(await typescript.textContent()).toBe(typescriptExample);
        expect(await typescript.locator("script").count()).toBe(0);
      });

      test("renders code as plain text when the fence has an unsupported or missing language", async () => {
        const repository = "guide-ready";
        const { base, page, catalog } = desktop();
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
    });

    test("keeps long code inside the full-width mobile view and restores scroll and focus", async () => {
      const { base, browser } = readme();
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
  },
);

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
