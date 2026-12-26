import { expect, test } from "bun:test";

import { DEFAULT_CATALOG_QUERY } from "../libs/catalog/defaults";
import { createCatalogFixture } from "./fixtures/catalog";

test("the default query includes all repositories and sorts by update time", () => {
  expect(DEFAULT_CATALOG_QUERY).toEqual({
    q: "",
    language: "",
    fork: "all",
    sort: "updated",
  });
});

test("the catalog fixture includes the cases needed by the list and search", () => {
  const { owner, items } = createCatalogFixture();
  expect(items.some(({ description }) => description === null)).toBe(true);
  expect(items.some(({ language }) => language === null)).toBe(true);
  expect(items.some(({ description }) => description?.includes("公開"))).toBe(
    true,
  );
  expect(items.some(({ name }) => name.length >= 70)).toBe(true);
  expect(items.some(({ fork }) => fork)).toBe(true);
  expect(items.some(({ fork }) => !fork)).toBe(true);
  expect(new Set(items.map(({ updatedAt }) => updatedAt)).size).toBeLessThan(
    items.length,
  );

  expect(owner.url).toBe(`https://github.com/${owner.login}`);
  for (const item of items) {
    expect(item.fullName).toBe(`${owner.login}/${item.name}`);
    expect(item.url).toBe(`${owner.url}/${item.name}`);
    expect(Number.isFinite(Date.parse(item.updatedAt ?? ""))).toBe(true);
  }
});

test.each([0, 100, 101, 205])(
  "the catalog fixture returns exactly %i distinct repositories",
  (count) => {
    const { items } = createCatalogFixture(count);
    expect(items).toHaveLength(count);
    expect(new Set(items.map(({ id }) => id)).size).toBe(count);
    expect(new Set(items.map(({ fullName }) => fullName)).size).toBe(count);
    expect(createCatalogFixture(count).items).toEqual(items);
  },
);
