import { expect, test } from "bun:test";

import { renderToStaticMarkup } from "react-dom/server";

import type { Repository } from "@/libs/catalog/types";

import { RepositoryList } from "../app/components/repositories/RepositoryList";
import { createCatalogFixture } from "./fixtures/catalog";

function renderList(items: Repository[]) {
  return renderToStaticMarkup(
    <RepositoryList items={items} onPreview={() => {}} />,
  );
}

test("each row shows the corresponding repository's details in the supplied order", () => {
  const { items } = createCatalogFixture();
  items.reverse();

  const html = renderList(items);
  const rows = html.match(/<li\b[^>]*>[\s\S]*?<\/li>/g) ?? [];
  expect(rows).toHaveLength(items.length);

  const details = rows.map((row) => ({
    links: Array.from(
      row.matchAll(/<a\b[^>]+href="([^"]+)">([^<]+)<\/a>/g),
      ([, url, name]) => ({ url, name }),
    ),
    descriptions: Array.from(
      row.matchAll(/<p\b[^>]*>([^<]*)<\/p>/g),
      ([, description]) => description,
    ),
    fork: row.includes(">Fork</span>"),
    language: row.match(
      />Primary language: <\/span>(?:<span\b[^>]*><\/span>)?([^<]+)<\/div>/,
    )?.[1],
    updatedAt: row.match(
      />Updated: <\/span><time\b[^>]* dateTime="([^"]+)">/,
    )?.[1],
  }));

  expect(details).toEqual(
    items.map(({ url, name, description, fork, language, updatedAt }) => ({
      links: [{ url, name }],
      descriptions: description ? [description] : [],
      fork,
      language: language ?? "Not set",
      updatedAt: updatedAt ?? undefined,
    })),
  );
  expect(html).not.toContain("No description provided");
});

test("the list formats update dates in English and UTC near midnight", () => {
  const [repository] = createCatalogFixture(1).items;
  const boundary = renderList([
    { ...repository, updatedAt: "2026-12-15T23:59:59Z" },
  ]);
  expect(boundary).toContain(
    'dateTime="2026-12-15T23:59:59Z">Dec 15, 2026</time>',
  );
});

test("the list shows an unknown update date when it is unavailable", () => {
  const [repository] = createCatalogFixture(1).items;
  const html = renderList([{ ...repository, updatedAt: null }]);

  expect(html).toContain("Updated: </span>Unknown");
  expect(html).not.toContain("<time");
});

test("the list accepts an empty result without adding rows", () => {
  const { items } = createCatalogFixture(0);
  const html = renderList(items);

  expect(html).not.toContain("<li");
});
