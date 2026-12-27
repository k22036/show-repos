import { expect, test } from "bun:test";

import { createLoader, createSerializer } from "nuqs/server";

import { DEFAULT_CATALOG_QUERY } from "@/libs/catalog/defaults";
import { catalogQueryParsers } from "@/libs/catalog/queryParams";
import type { CatalogQuery } from "@/libs/catalog/types";

const loadQuery = createLoader(catalogQueryParsers);
const serializeQuery = createSerializer(catalogQueryParsers);

test("round-trips Japanese text, URL punctuation, and each filter field", () => {
  const query: CatalogQuery = {
    q: "日本語 🗃️ + & # ? % /",
    language: "C++",
    fork: "exclude",
    sort: "name",
  };

  const search = serializeQuery(query);

  expect(Object.fromEntries(new URLSearchParams(search))).toEqual({ ...query });
  expect(loadQuery(search)).toEqual(query);
});

test("preserves percent escapes in unrelated parameter names when serializing an existing query", () => {
  const search = serializeQuery(
    "?view%252Fmode=compact&view%252Fmode=details",
    {
      q: "repo",
    },
  );

  const params = new URLSearchParams(search);
  expect(params.getAll("view%2Fmode")).toEqual(["compact", "details"]);
  expect(params.get("q")).toBe("repo");
});

test.each([
  ["view%09mode", "view\tmode"],
  ["view%0Amode", "view\nmode"],
  ["view%0Dmode", "view\rmode"],
])("preserves the parameter name %s in a parsed URL", (encodedKey, key) => {
  const search = serializeQuery(`?${encodedKey}=compact&viewmode=wide`, {
    q: "repo",
  });

  const { searchParams } = new URL(search, "https://example.test/");
  expect(searchParams.get(key)).toBe("compact");
  expect(searchParams.getAll("viewmode")).toEqual(["wide"]);
});

test.each([
  ["fork=invalid&sort=name", { sort: "name" }],
  ["fork=only&sort=invalid", { fork: "only" }],
] satisfies [string, Partial<CatalogQuery>][])(
  "falls back only for the invalid field in %s",
  (search, validFilters) => {
    expect(loadQuery(`?q=repo&language=CSS&${search}`)).toEqual({
      ...DEFAULT_CATALOG_QUERY,
      q: "repo",
      language: "CSS",
      ...validFilters,
    });
  },
);

test("uses the shared defaults when search params are missing", () => {
  expect(loadQuery("?user=octocat")).toEqual(DEFAULT_CATALOG_QUERY);
  expect(serializeQuery(DEFAULT_CATALOG_QUERY)).toBe("");
});
