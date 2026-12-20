import type { Repository } from "@/libs/catalog/types";

import { RepositoryRow } from "./RepositoryRow";

import styles from "./RepositoryList.module.css";

export function RepositoryList({ items }: { items: readonly Repository[] }) {
  return (
    <ul className={styles.list} role="list">
      {items.map((repository) => (
        <RepositoryRow key={repository.id} repository={repository} />
      ))}
    </ul>
  );
}
