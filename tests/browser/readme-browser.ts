import { afterAll, afterEach, beforeAll, beforeEach } from "bun:test";

import { type Browser, chromium, type Page } from "playwright";

import { createNextProductionProject } from "../fixtures/next-production";
import { startReadmeGitHubMock } from "../fixtures/readme-github";
import { startReadmeRequestObserver } from "../fixtures/readme-request-observer";
import { CatalogPage } from "./CatalogPage";

export function setupReadmeBrowser() {
  const resources = new AsyncDisposableStack();
  let environment: {
    base: string;
    browser: Browser;
    github: ReturnType<typeof startReadmeGitHubMock>;
    readmeObserver: ReturnType<typeof startReadmeRequestObserver>;
  };

  beforeAll(async () => {
    const github = startReadmeGitHubMock();
    resources.defer(github.stop);
    const project = resources.use(
      await createNextProductionProject(github.origin, {
        githubToken: "catalog-test-token",
      }),
    );
    await project.build();
    const server = resources.use(project.start());
    const readmeObserver = startReadmeRequestObserver(
      await server.waitForUrl(),
    );
    resources.defer(readmeObserver.stop);
    const browser = await chromium.launch();
    resources.defer(() => browser.close());
    environment = {
      base: readmeObserver.origin,
      browser,
      github,
      readmeObserver,
    };
  }, 120_000);

  afterAll(() => resources.disposeAsync());
  return () => environment;
}

export function setupDesktopPage(
  readme: ReturnType<typeof setupReadmeBrowser>,
) {
  let page: Page;
  let catalog: CatalogPage;

  beforeEach(async () => {
    page = await readme().browser.newPage({
      viewport: { width: 1280, height: 720 },
    });
    catalog = new CatalogPage(page);
  });

  afterEach(async () => {
    await page?.close();
  });

  return () => ({ ...readme(), page, catalog });
}
