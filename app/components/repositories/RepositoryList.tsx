import type { Repository } from "@/libs/catalog/types";

import { RepositoryRow } from "./RepositoryRow";

export function RepositoryList({ items }: { items: readonly Repository[] }) {
  return (
    <ul
      className="@container divide-y divide-[var(--line,#d9d8cf)]"
      role="list"
    >
      {items.map((repository) => (
        <RepositoryRow key={repository.id} repository={repository} />
      ))}
    </ul>
  );
}
