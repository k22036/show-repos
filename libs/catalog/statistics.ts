import type { Repository } from "./types";

export function getRepositoryStatistics(items: readonly Repository[]) {
  const languages = new Map<string | null, number>();
  let stars = 0;
  let forks = 0;
  let missingStars = 0;
  let missingForks = 0;
  let forkedRepositories = 0;

  for (const item of items) {
    languages.set(item.language, (languages.get(item.language) ?? 0) + 1);
    if (item.stars === null) missingStars++;
    else stars += item.stars;
    if (item.forks === null) missingForks++;
    else forks += item.forks;
    if (item.fork) forkedRepositories++;
  }

  return {
    languages: [...languages].toSorted(
      ([a, countA], [b, countB]) =>
        countB - countA || (a ?? "").localeCompare(b ?? "", "en"),
    ),
    stars,
    forks,
    missingStars,
    missingForks,
    forkedRepositories,
  };
}
