import { afterEach, beforeEach, expect, test } from "bun:test";

import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { unstable_createAdapterProvider } from "nuqs/adapters/custom";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { act, Suspense, use } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";

import { CatalogExplorer } from "@/app/components/explorer/CatalogExplorer";
import { CatalogPage } from "@/app/components/explorer/CatalogPage";

import { createCatalogFixture } from "./fixtures/catalog";

let root: Root;
let container: HTMLElement;

beforeEach(() => {
  GlobalRegistrator.register({ url: "https://example.test/" });
  Object.defineProperty(globalThis, "IS_REACT_ACT_ENVIRONMENT", {
    configurable: true,
    value: true,
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  try {
    act(() => root.unmount());
  } finally {
    Reflect.deleteProperty(globalThis, "IS_REACT_ACT_ENVIRONMENT");
    await GlobalRegistrator.unregister();
  }
});

test("keeps a repository link focused when the initial URL search resolves", async () => {
  const { items } = createCatalogFixture();
  const { promise, resolve } = Promise.withResolvers<URLSearchParams>();
  const Adapter = unstable_createAdapterProvider(function useDelayedQuery() {
    return {
      searchParams: use(promise),
      updateUrl: () => {
        throw new Error("Restoring a URL search should not update the URL.");
      },
    };
  });

  await act(() => {
    root.render(
      <Suspense>
        <Adapter>
          <CatalogExplorer items={items} />
        </Adapter>
      </Suspense>,
    );
    return Promise.resolve();
  });

  expect(repositoryNames()).toHaveLength(items.length);
  const link = container.querySelector<HTMLAnchorElement>(
    'li a[href$="/catalog-search"]',
  );
  if (!link) throw new Error("Missing repository link.");
  link.focus();
  expect(document.activeElement).toBe(link);

  await act(() => {
    resolve(new URLSearchParams({ q: "教室" }));
    return promise;
  });

  expect(repositoryNames()).toEqual(["catalog-search"]);
  expect(container.querySelector("li a")).toBe(link);
  expect(document.activeElement).toBe(link);
});

test("typing a search updates the repository results and the URL query", async () => {
  const { owner, items } = createCatalogFixture();
  let lastSearchParams: URLSearchParams | undefined;
  act(() => {
    root.render(
      <NuqsTestingAdapter
        hasMemory
        searchParams={{ user: owner.login }}
        onUrlUpdate={({ searchParams }) => {
          lastSearchParams = searchParams;
        }}
      >
        <CatalogExplorer items={items} />
      </NuqsTestingAdapter>,
    );
  });

  const search = container.querySelector<HTMLInputElement>(
    'input[type="search"]',
  );
  if (!search) throw new Error("Missing search input.");
  expect(search.value).toBe("");
  expect(repositoryNames()).toHaveLength(items.length);

  // The native setter mimics typing without updating React's value tracker.
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set?.bind(search);
  if (!setValue) throw new Error("Missing native input value setter.");

  await act(async () => {
    search.focus();
    setValue("教室");
    search.dispatchEvent(new InputEvent("input", { bubbles: true }));
    // React's input-event fallback also checks the focused field on keyup.
    search.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true }));
    await expect.poll(() => lastSearchParams?.get("q")).toBe("教室");
  });

  expect(search.value).toBe("教室");
  expect(lastSearchParams?.get("user")).toBe(owner.login);
  expect(resultCount()).toBe("1 result");
  expect(repositoryNames()).toEqual(["catalog-search"]);
});

test("restores a search from the URL, removes an individual filter, and clears all filters", async () => {
  const catalog = createCatalogFixture(105);
  let lastSearchParams: URLSearchParams | undefined;
  act(() => {
    root.render(
      <CatalogPage owner={catalog.owner} total={catalog.items.length}>
        <NuqsTestingAdapter
          hasMemory
          searchParams={{ q: "教室", user: catalog.owner.login }}
          onUrlUpdate={({ searchParams }) => {
            lastSearchParams = searchParams;
          }}
        >
          <CatalogExplorer items={catalog.items} />
        </NuqsTestingAdapter>
      </CatalogPage>,
    );
  });

  const search = container.querySelector<HTMLInputElement>(
    'input[type="search"]',
  );
  const language = container.querySelector("select");
  if (!search || !language)
    throw new Error("Missing search and language controls.");

  const selectLanguage = async (value: string) => {
    await act(async () => {
      language.value = value;
      language.dispatchEvent(new Event("change", { bubbles: true }));
      await expect
        .poll(() => lastSearchParams?.get("language"))
        .toBe(value || null);
    });
  };

  expect(search.value).toBe("教室");
  expect(resultCount()).toBe("1 result");
  expect(repositoryNames()).toEqual(["catalog-search"]);

  await selectLanguage("Swift");
  expect(lastSearchParams?.get("language")).toBe("Swift");
  expect(resultCount()).toBe("0 results");
  expect(
    container.querySelector('[aria-label="Repository results"] h2')
      ?.textContent,
  ).toBe("No matching repositories");
  expect(container.textContent).toContain("105 repositories in total");

  await selectLanguage("");
  expect(lastSearchParams?.has("language")).toBe(false);
  expect(lastSearchParams?.get("q")).toBe("教室");
  expect(search.value).toBe("教室");
  expect(repositoryNames()).toEqual(["catalog-search"]);

  await act(async () => {
    [...container.querySelectorAll("button")]
      .find((button) => button.textContent === "Clear all")
      ?.click();
    await expect.poll(() => lastSearchParams?.has("q")).toBe(false);
  });
  expect(search.value).toBe("");
  expect(lastSearchParams?.toString()).toBe(`user=${catalog.owner.login}`);
  expect(resultCount()).toBe("105 results");
  expect(repositoryNames()).toHaveLength(105);
  expect(repositoryNames()[0]).toBe("catalog-search");
});

test("displays filtered totals and explains unavailable values", () => {
  const { items } = createCatalogFixture();
  items[0].stars = null;
  items[1].forks = null;
  act(() => {
    root.render(
      <NuqsTestingAdapter hasMemory>
        <CatalogExplorer items={items} />
      </NuqsTestingAdapter>,
    );
  });

  const metric = (label: string) => {
    const term = [...container.querySelectorAll("dt")].find(
      (element) => element.textContent === label,
    );
    if (!term?.parentElement) throw new Error(`Missing metric: ${label}`);
    return term.parentElement.textContent;
  };
  expect(metric("Total stars")).toBe(
    "Total stars20Excludes 1 unavailable value.",
  );
  expect(metric("Total forks received")).toBe(
    "Total forks received4Excludes 1 unavailable value.",
  );

  const language = container.querySelector("select");
  if (!language) throw new Error("Missing language filter.");
  act(() => {
    language.value = "Python";
    language.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(metric("Total stars")).toBe("Total stars4");
  expect(metric("Total forks received")).toBe("Total forks received1");
});

test("scales language bars relative to the largest repository count", () => {
  const { items } = createCatalogFixture();
  act(() => {
    root.render(
      <NuqsTestingAdapter hasMemory>
        <CatalogExplorer items={items} />
      </NuqsTestingAdapter>,
    );
  });

  const statistics = container.querySelector(
    'section[aria-label="Repository statistics"]',
  );
  if (!statistics) throw new Error("Missing repository statistics.");
  const barWidth = (label: string) => {
    const row = [...statistics.querySelectorAll("li")].find(
      (element) => element.querySelector("span")?.textContent === label,
    );
    const bar = row?.querySelector<HTMLElement>('[aria-hidden="true"] > div');
    if (!bar) throw new Error(`Missing language bar: ${label}`);
    return bar.style.width;
  };

  expect(barWidth("No primary language")).toBe("100%");
  expect(barWidth("Python")).toBe("50%");
});

test("updates open statistics with the search, language, and fork filters", () => {
  const { items } = createCatalogFixture();
  act(() => {
    root.render(
      <NuqsTestingAdapter hasMemory>
        <CatalogExplorer items={items} />
      </NuqsTestingAdapter>,
    );
  });
  const details = container.querySelector("details");
  const language = container.querySelectorAll("select")[0];
  const fork = container.querySelectorAll("select")[1];
  const search = container.querySelector<HTMLInputElement>(
    'input[type="search"]',
  );
  if (!details || !language || !fork || !search)
    throw new Error("Missing controls.");
  details.open = true;
  expect(details.textContent).toContain("Based on 6 matching repositories.");
  expect(details.textContent).toContain("No primary language2");

  act(() => {
    language.value = "Python";
    language.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(details.textContent).toContain("Based on 1 matching repository.");
  expect(details.textContent).toContain("Python1");
  expect(details.textContent).toContain("Repositories that are forks1");

  act(() => {
    fork.value = "exclude";
    fork.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(details.open).toBe(true);
  expect(details.textContent).toContain("Based on 0 matching repositories.");
  expect(details.textContent).toContain("No repositories to summarize.");

  act(() => {
    language.value = "";
    language.dispatchEvent(new Event("change", { bubbles: true }));
  });
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set?.bind(search);
  if (!setValue) throw new Error("Missing native input value setter.");
  act(() => {
    search.focus();
    setValue("教室");
    search.dispatchEvent(new InputEvent("input", { bubbles: true }));
    search.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true }));
  });
  expect(details.textContent).toContain("Based on 1 matching repository.");
  expect(details.textContent).toContain("TypeScript1");
});

test("applies URL sort and fork settings when displaying repositories beyond the first 100", () => {
  const { items } = createCatalogFixture(105);
  act(() => {
    root.render(
      <NuqsTestingAdapter searchParams="?sort=name&fork=exclude">
        <CatalogExplorer items={items} />
      </NuqsTestingAdapter>,
    );
  });

  expect(resultCount()).toBe("104 results");
  expect(repositoryNames().slice(0, 2)).toEqual([
    "catalog-search",
    "empty-template",
  ]);
  expect(repositoryNames()).toContain("sample-repo-105");
  expect(repositoryNames()).not.toContain("archive-fork");
});

test("keeps a language selected from the URL even when no repository uses it", () => {
  const { items } = createCatalogFixture();
  act(() => {
    root.render(
      <NuqsTestingAdapter searchParams={{ language: "Visual Basic" }}>
        <CatalogExplorer items={items} />
      </NuqsTestingAdapter>,
    );
  });

  const language = container.querySelector("select");
  expect(language?.selectedOptions[0]?.textContent).toBe("Visual Basic");
  expect(resultCount()).toBe("0 results");
});

test("restores and updates the slash shortcut preference and skips IME composition", () => {
  const storageKey = "show-repos:slash-shortcut-enabled";
  window.localStorage.setItem(storageKey, "false");
  const { items } = createCatalogFixture();
  act(() => {
    root.render(
      <NuqsTestingAdapter>
        <CatalogExplorer items={items} />
      </NuqsTestingAdapter>,
    );
  });

  const search = container.querySelector('input[type="search"]');
  const shortcut = container.querySelector<HTMLInputElement>(
    'input[type="checkbox"]',
  );
  const clearAll = container.querySelector("button");
  if (!search || !shortcut || !clearAll)
    throw new Error("Missing search controls.");

  const pressSlash = (init?: KeyboardEventInit) =>
    clearAll.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "/",
        bubbles: true,
        cancelable: true,
        ...init,
      }),
    );

  clearAll.focus();
  expect(shortcut.checked).toBe(false);
  expect(pressSlash()).toBe(true);
  expect(document.activeElement).toBe(clearAll);

  act(() => shortcut.click());
  expect(window.localStorage.getItem(storageKey)).toBe("true");
  expect(pressSlash({ isComposing: true })).toBe(true);
  expect(pressSlash({ keyCode: 229 })).toBe(true);
  expect(document.activeElement).toBe(clearAll);
  expect(pressSlash()).toBe(false);
  expect(document.activeElement).toBe(search);

  act(() => shortcut.click());
  clearAll.focus();
  expect(window.localStorage.getItem(storageKey)).toBe("false");
  expect(pressSlash()).toBe(true);
  expect(document.activeElement).toBe(clearAll);
});

function resultCount() {
  return container.querySelector('[role="status"]')?.textContent;
}

function repositoryNames() {
  return Array.from(
    container.querySelectorAll("li a"),
    (link) => link.textContent,
  );
}
