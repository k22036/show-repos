import { expect, test } from "bun:test";

import { DEFAULT_CATALOG_QUERY } from "../libs/catalog/defaults";
import { selectRepositories } from "../libs/catalog/selectRepositories";
import { createCatalogFixture } from "./fixtures/catalog";

test.each([
  ["  CATALOG-SEARCH  ", "catalog-search"],
  ["REPOSITORY CATALOG", "project-notes"],
  ["言語や用途", "catalog-search"],
  ["empty-template", "empty-template"],
])("matches %s in repository names or descriptions", (q, name) => {
  const { items } = createCatalogFixture();

  expect(
    selectRepositories(items, { ...DEFAULT_CATALOG_QUERY, q }).map(
      (item) => item.name,
    ),
  ).toEqual([name]);
});

test("combines search, language, and fork filters", () => {
  const [template, search, longName, archive, notes] =
    createCatalogFixture().items;
  const archiveNotes = {
    ...notes,
    description: "Notes on the archive",
    language: "Python",
  };
  const items = [template, search, longName, archive, archiveNotes];
  const query = {
    ...DEFAULT_CATALOG_QUERY,
    q: "ARCHIVE",
    language: "Python",
  };

  expect(selectRepositories(items, query)).toEqual([archive, archiveNotes]);
  expect(selectRepositories(items, { ...query, fork: "only" })).toEqual([
    archive,
  ]);
  expect(selectRepositories(items, { ...query, fork: "exclude" })).toEqual([
    archiveNotes,
  ]);
  expect(
    selectRepositories(items, { ...query, language: "TypeScript" }),
  ).toEqual([]);
  expect(selectRepositories(items, { ...query, q: "not present" })).toEqual([]);
});

test("sorts by newest update with stable ties and leaves undated repositories last", () => {
  const [template, search, longName, archive, notes] =
    createCatalogFixture().items;
  const missingDate = { ...notes, updatedAt: null };
  const sameUpdate = { ...archive, updatedAt: "2026-12-15T12:00:00.000Z" };
  const items = Object.freeze([
    template,
    longName,
    sameUpdate,
    search,
    missingDate,
  ]);

  expect(selectRepositories(items, DEFAULT_CATALOG_QUERY)).toEqual([
    search,
    template,
    sameUpdate,
    longName,
    missingDate,
  ]);
  expect(
    selectRepositories(items, { ...DEFAULT_CATALOG_QUERY, q: "  " }),
  ).toHaveLength(items.length);
});

test("sorts repository names in ascending order regardless of case", () => {
  const [template, search, longName, archive, notes] =
    createCatalogFixture().items;
  const mixedCaseName = { ...notes, name: "Project-notes" };
  const items = Object.freeze([
    template,
    search,
    longName,
    archive,
    mixedCaseName,
  ]);

  expect(
    selectRepositories(items, { ...DEFAULT_CATALOG_QUERY, sort: "name" }),
  ).toEqual([archive, search, template, mixedCaseName, longName]);
});

test("searches past the first 100 repositories and accepts an empty catalog", () => {
  const { items } = createCatalogFixture(105);

  expect(
    selectRepositories(items, {
      ...DEFAULT_CATALOG_QUERY,
      q: "sample-repo-105",
    }).map(({ name }) => name),
  ).toEqual(["sample-repo-105"]);
  expect(selectRepositories([], DEFAULT_CATALOG_QUERY)).toEqual([]);
});
