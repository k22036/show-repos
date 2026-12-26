import { expect, test } from "bun:test";

import { renderToStaticMarkup } from "react-dom/server";

import { RepositoryList } from "../app/components/repositories/RepositoryList";
import { createCatalogFixture } from "./fixtures/catalog";

test("each row shows the corresponding repository's details in the supplied order", () => {
  const { items } = createCatalogFixture();
  items.reverse();

  const html = renderToStaticMarkup(<RepositoryList items={items} />);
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
      />主な言語：<\/span>(?:<span\b[^>]*><\/span>)?([^<]+)<\/div>/,
    )?.[1],
    updatedAt: row
      .match(/>更新日：<\/span><time\b[^>]* dateTime="([^"]+)">([^<]+)<\/time>/)
      ?.slice(1),
  }));

  expect(details).toEqual(
    items.map(({ url, name, description, fork, language, updatedAt }) => ({
      links: [{ url, name }],
      descriptions: description ? [description] : [],
      fork,
      language: language ?? "未設定",
      updatedAt: updatedAt
        ? [updatedAt, updatedAt.slice(0, 10).replace(/-/g, "/")]
        : undefined,
    })),
  );
  expect(html).not.toContain("No description provided");
});

test("the list formats update dates in UTC near midnight", () => {
  const [repository] = createCatalogFixture(1).items;
  const boundary = renderToStaticMarkup(
    <RepositoryList
      items={[{ ...repository, updatedAt: "2026-12-15T23:59:59Z" }]}
    />,
  );
  expect(boundary).toContain('dateTime="2026-12-15T23:59:59Z">2026/12/15');
});

test("the list shows an unknown update date when it is unavailable", () => {
  const [repository] = createCatalogFixture(1).items;
  const html = renderToStaticMarkup(
    <RepositoryList items={[{ ...repository, updatedAt: null }]} />,
  );

  expect(html).toContain("更新日：</span>不明");
  expect(html).not.toContain("<time");
});

test("the list accepts an empty result without adding rows", () => {
  const { items } = createCatalogFixture(0);
  const html = renderToStaticMarkup(<RepositoryList items={items} />);

  expect(html).not.toContain("<li");
});
