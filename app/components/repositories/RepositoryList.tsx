import type { Repository } from "@/libs/catalog/types";

import { RepositoryRow } from "./RepositoryRow";

export function RepositoryList({
  items,
  previewId,
  onPreview,
}: {
  items: readonly Repository[];
  previewId?: Repository["id"];
  onPreview: (repository: Repository, trigger: HTMLButtonElement) => void;
}) {
  return (
    <div className="@container border-y border-line">
      <div
        aria-hidden="true"
        className="hidden repository-columns border-b border-line py-2 text-sm font-medium text-muted @min-[40rem]:grid"
      >
        <span>Repository</span>
        <span>Language</span>
        <span>Updated</span>
      </div>
      <ul className="divide-y divide-line" role="list">
        {items.map((repository) => (
          <RepositoryRow
            key={repository.id}
            repository={repository}
            previewOpen={repository.id === previewId}
            onPreview={onPreview}
          />
        ))}
      </ul>
    </div>
  );
}
