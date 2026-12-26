import type { CatalogQuery, Repository } from "./types";

export function selectRepositories(
  items: readonly Repository[],
  query: CatalogQuery,
): Repository[] {
  const search = query.q.trim().toLowerCase();
  const matches = items.filter(({ name, description, language, fork }) => {
    if (query.language !== "" && language !== query.language) return false;
    if (query.fork === "exclude" && fork) return false;
    if (query.fork === "only" && !fork) return false;

    return (
      search === "" ||
      name.toLowerCase().includes(search) ||
      (description ?? "").toLowerCase().includes(search)
    );
  });

  if (query.sort === "name") {
    return matches.toSorted((a, b) =>
      a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
    );
  }

  return matches.toSorted((a, b) => {
    const aTime = a.updatedAt === null ? -Infinity : Date.parse(a.updatedAt);
    const bTime = b.updatedAt === null ? -Infinity : Date.parse(b.updatedAt);
    return aTime === bTime ? 0 : bTime - aTime;
  });
}
