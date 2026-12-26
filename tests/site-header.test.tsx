import { expect, test } from "bun:test";

import { renderToStaticMarkup } from "react-dom/server";

import { SiteHeader } from "../app/components/header/SiteHeader";

test("the site owner's header links to their portfolio and GitHub profile", () => {
  const owner = { login: "K22036", url: "https://github.com/k22036" };
  const html = renderToStaticMarkup(<SiteHeader owner={owner} />);

  expect(html).toContain(`>@${owner.login}</p>`);
  expect(html).toContain('aria-label="Profile links"');
  expect(html).toContain(
    'href="https://k22036.github.io/portfolio/">Portfolio</a>',
  );
  expect(html).toContain(`aria-label="GitHub profile for ${owner.login}"`);
  expect(html).toContain(`href="${owner.url}"`);
});

test("another owner's header links only to the supplied GitHub profile", () => {
  const owner = {
    login: "catalog-fixture",
    url: "https://github.com/catalog-fixture/",
  };
  const html = renderToStaticMarkup(<SiteHeader owner={owner} />);

  expect(html).toContain(`>@${owner.login}</p>`);
  expect(html).toContain(`href="${owner.url}"`);
  expect(html.match(/<a\b/g)).toHaveLength(1);
});
