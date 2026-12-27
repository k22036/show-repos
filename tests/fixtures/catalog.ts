import type { Catalog, Repository } from "../../libs/catalog/types";

const login = "catalog-fixture";
const ownerUrl = `https://github.com/${login}`;
const sharedUpdatedAt = "2026-12-15T12:00:00Z";

const featuredRepositories: Pick<
  Repository,
  "name" | "description" | "language" | "updatedAt" | "fork"
>[] = [
  {
    name: "empty-template",
    description: null,
    language: null,
    updatedAt: sharedUpdatedAt,
    fork: false,
  },
  {
    name: "catalog-search",
    description:
      "公開リポジトリを言語や用途から探すためのツールです。教室で使えます。",
    language: "TypeScript",
    updatedAt: "2026-12-16T09:00:00Z",
    fork: false,
  },
  {
    name: "very-long-repository-name-for-testing-wrapping-in-a-narrow-public-repository-list",
    description:
      "A sample for testing long repository names on narrow screens.",
    language: "CSS",
    updatedAt: "2026-12-14T08:00:00Z",
    fork: false,
  },
  {
    name: "archive-fork",
    description: null,
    language: "Python",
    updatedAt: sharedUpdatedAt,
    fork: true,
  },
  {
    name: "project-notes",
    description: "Notes and examples for the repository catalog.",
    language: null,
    updatedAt: "2026-12-13T10:00:00Z",
    fork: false,
  },
  {
    name: "swift-notes",
    description: "A Swift app for keeping notes.",
    language: "Swift",
    updatedAt: "2026-12-11T12:00:00Z",
    fork: false,
  },
];

/** Returns fresh sample data with exactly `count` items and no API calls. */
export function createCatalogFixture(
  count = featuredRepositories.length,
): Catalog {
  const items = Array.from({ length: count }, (_, index): Repository => {
    const id = index + 1;
    const sample = featuredRepositories.at(index) ?? {
      name: `sample-repo-${id}`,
      description: `Example repository ${id}`,
      language: "JavaScript",
      updatedAt: "2026-12-12T10:00:00Z",
      fork: false,
    };

    return {
      ...sample,
      id,
      fullName: `${login}/${sample.name}`,
      url: `${ownerUrl}/${sample.name}`,
      stars: id % 10,
      forks: id % 3,
      defaultBranch: "main",
    };
  });

  return { owner: { login, url: ownerUrl }, items };
}
