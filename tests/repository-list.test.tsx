import { expect, test } from "bun:test";

import { renderToStaticMarkup } from "react-dom/server";

import { RepositoryList } from "../app/components/repositories/RepositoryList";
import { createCatalogFixture } from "./fixtures/catalog";

test("the list preserves item order, links names to GitHub, and shows descriptions", () => {
  const { items } = createCatalogFixture();
  items.reverse();

  const html = renderToStaticMarkup(<RepositoryList items={items} />);
  const links = Array.from(
    html.matchAll(/<a[^>]+href="([^"]+)">([^<]+)<\/a>/g),
    ([, href, name]) => ({ href, name }),
  );

  expect(links).toEqual(items.map(({ url, name }) => ({ href: url, name })));
  for (const { description } of items) {
    if (description) {
      expect(html).toContain(`>${description}</p>`);
    }
  }
  expect(html.match(/<p[ >]/g)).toHaveLength(3);
  expect(html).not.toContain("No description provided");
});

test("the list labels forks and languages and formats update dates in UTC", () => {
  const { items } = createCatalogFixture();
  const html = renderToStaticMarkup(<RepositoryList items={items} />);

  expect(html.match(/>Fork<\/span>/g)).toHaveLength(1);
  expect(html).toContain("主な言語：");
  expect(html).toContain("TypeScript");
  expect(html.match(/>未設定<\/div>/g)).toHaveLength(2);
  expect(html).toContain("更新日：");
  expect(
    html.match(/dateTime="2026-12-15T12:00:00Z">2026\/12\/15/g),
  ).toHaveLength(2);

  const [repository] = createCatalogFixture(1).items;
  const boundary = renderToStaticMarkup(
    <RepositoryList
      items={[{ ...repository, updatedAt: "2026-12-15T23:59:59Z" }]}
    />,
  );
  expect(boundary).toContain('dateTime="2026-12-15T23:59:59Z">2026/12/15');
});

test("the list accepts an empty result without adding rows", () => {
  const { items } = createCatalogFixture(0);
  const html = renderToStaticMarkup(<RepositoryList items={items} />);

  expect(html).not.toContain("<li");
});
