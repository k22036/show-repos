import { afterEach, beforeEach, expect, mock, test } from "bun:test";

import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import type { UrlUpdateEvent } from "nuqs/adapters/testing";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";

import { useCatalogQuery } from "@/app/hooks/useCatalogQuery";
import { DEFAULT_CATALOG_QUERY } from "@/libs/catalog/defaults";
import type { CatalogQuery } from "@/libs/catalog/types";

let container: HTMLElement;
let root: Root;
const onUrlUpdate = mock<(event: UrlUpdateEvent) => void>();

beforeEach(() => {
  onUrlUpdate.mockClear();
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

test("passes shallow routing, history replacement, and no-scroll options to nuqs", async () => {
  const query: CatalogQuery = {
    ...DEFAULT_CATALOG_QUERY,
    q: "日本語 & C++",
    sort: "name",
  };

  renderQuery("?user=octocat&view=compact&language=CSS&fork=only", query);
  await clickSetQuery();

  expect(container.querySelector("output")?.textContent).toBe(
    JSON.stringify(query),
  );
  const update = onUrlUpdate.mock.calls[0]?.[0];
  expect(Object.fromEntries(update?.searchParams ?? [])).toEqual({
    user: "octocat",
    view: "compact",
    q: query.q,
    sort: query.sort,
  });
  expect(update?.options).toMatchObject({
    history: "replace",
    scroll: false,
    shallow: true,
  });
});

test("preserves percent escapes in unrelated parameter names", async () => {
  renderQuery(
    "?view%252Fmode=compact&view%252Fmode=details&layout%20mode%3F=wide",
    { ...DEFAULT_CATALOG_QUERY, q: "repo" },
  );
  await clickSetQuery();

  const queryString = onUrlUpdate.mock.calls[0]?.[0].queryString;
  const params = new URLSearchParams(queryString);
  expect(params.getAll("view%2Fmode")).toEqual(["compact", "details"]);
  expect(queryString).toContain("&layout mode%3F=wide");
});

test.each([
  ["view%09mode", "view\tmode"],
  ["view%0Amode", "view\nmode"],
  ["view%0Dmode", "view\rmode"],
])(
  "keeps the parameter name %s when parsing the updated URL",
  async (encodedKey, key) => {
    renderQuery(`?${encodedKey}=compact&viewmode=wide`, {
      ...DEFAULT_CATALOG_QUERY,
      q: "repo",
    });
    await clickSetQuery();

    const queryString = onUrlUpdate.mock.calls[0]?.[0].queryString;
    const { searchParams } = new URL(
      queryString ?? "",
      "https://example.test/",
    );
    expect(searchParams.get(key)).toBe("compact");
    expect(searchParams.getAll("viewmode")).toEqual(["wide"]);
  },
);

test("clears all catalog keys while retaining the user parameter", async () => {
  renderQuery("?q=repo&language=CSS&fork=only&sort=name&user=octocat");
  await clickSetQuery();

  expect(container.querySelector("output")?.textContent).toBe(
    JSON.stringify(DEFAULT_CATALOG_QUERY),
  );
  expect(onUrlUpdate.mock.calls[0]?.[0].queryString).toBe("?user=octocat");
});

test("restores query state from navigation without writing back to the URL", () => {
  for (const q of ["direct link", "previous entry", "direct link"]) {
    renderQuery(new URLSearchParams({ q, fork: "invalid", sort: "name" }));

    expect(container.querySelector("output")?.textContent).toBe(
      JSON.stringify({ ...DEFAULT_CATALOG_QUERY, q, sort: "name" }),
    );
  }
  expect(onUrlUpdate).not.toHaveBeenCalled();
});

function renderQuery(
  searchParams: string | URLSearchParams,
  nextQuery: CatalogQuery = DEFAULT_CATALOG_QUERY,
) {
  act(() => {
    root.render(
      <NuqsTestingAdapter
        hasMemory
        onUrlUpdate={onUrlUpdate}
        searchParams={searchParams}
      >
        <CatalogQueryProbe nextQuery={nextQuery} />
      </NuqsTestingAdapter>,
    );
  });
}

async function clickSetQuery() {
  await act(async () => {
    container.querySelector("button")?.click();
    await expect.poll(() => onUrlUpdate.mock.calls.length).toBe(1);
  });
}

function CatalogQueryProbe({ nextQuery }: { nextQuery: CatalogQuery }) {
  const { query, setQuery } = useCatalogQuery();

  return (
    <>
      <output>{JSON.stringify(query)}</output>
      <button type="button" onClick={() => void setQuery(nextQuery)}>
        Set query
      </button>
    </>
  );
}
