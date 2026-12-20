import type { Repository } from "@/libs/catalog/types";

import { RepositoryRow } from "./RepositoryRow";

export function RepositoryList({ items }: { items: readonly Repository[] }) {
  return (
    <ul
      className="@container/repositories list-none border-bs border-[color:var(--line,#d9d8cf)] empty:border-bs-0"
      role="list"
    >
      {items.map((repository) => (
        <RepositoryRow key={repository.id} repository={repository} />
      ))}
    </ul>
  );
}
