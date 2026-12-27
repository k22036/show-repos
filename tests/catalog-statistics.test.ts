import { expect, test } from "bun:test";

import { getRepositoryStatistics } from "@/libs/catalog/statistics";

import { createCatalogFixture } from "./fixtures/catalog";

test("summarizes primary language counts and distinguishes received forks from forked repositories", () => {
  const { items } = createCatalogFixture();
  items[0].stars = null;
  items[1].forks = null;
  const stats = getRepositoryStatistics(items);
  expect(stats.languages).toEqual([
    [null, 2],
    ["CSS", 1],
    ["Python", 1],
    ["Swift", 1],
    ["TypeScript", 1],
  ]);
  expect(stats.languages.reduce((sum, [, count]) => sum + count, 0)).toBe(
    items.length,
  );
  expect(stats.stars).toBe(20);
  expect(stats.missingStars).toBe(1);
  expect(stats.forks).toBe(4);
  expect(stats.missingForks).toBe(1);
  expect(stats.forkedRepositories).toBe(1);
});

test("handles empty, single-language, and many-language results", () => {
  expect(getRepositoryStatistics([]).languages).toEqual([]);
  const { items } = createCatalogFixture(105);
  for (const item of items) item.language = "TypeScript";
  expect(getRepositoryStatistics(items).languages).toEqual([
    ["TypeScript", 105],
  ]);
  for (const item of items) item.language = `Language ${item.id}`;
  const languages = getRepositoryStatistics(items).languages;
  expect(languages).toHaveLength(105);
  expect(languages.reduce((sum, [, count]) => sum + count, 0)).toBe(105);
});
