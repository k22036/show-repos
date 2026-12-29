import { useLayoutEffect, useRef, useState } from "react";

import type { Repository } from "@/libs/catalog/types";

import { ReadmePreview } from "../readme/ReadmePreview";
import { RepositoryList } from "../repositories/RepositoryList";

export function CatalogResults({ items }: { items: readonly Repository[] }) {
  const [preview, setPreview] = useState<Repository | null>(null);
  const results = useRef<HTMLElement>(null);
  const invocation = useRef<{
    repositoryId: Repository["id"];
    trigger: HTMLButtonElement;
    scrollY: number;
    top: number;
  } | null>(null);

  function openPreview(repository: Repository, trigger: HTMLButtonElement) {
    if (preview?.id === repository.id) {
      setPreview(null);
      return;
    }
    invocation.current = {
      repositoryId: repository.id,
      trigger,
      scrollY: window.scrollY,
      top: trigger.getBoundingClientRect().top,
    };
    setPreview(repository);
  }

  useLayoutEffect(() => {
    const openedFrom = invocation.current;
    if (!openedFrom) return;
    const { repositoryId, scrollY, top } = openedFrom;
    const trigger = openedFrom.trigger.isConnected
      ? openedFrom.trigger
      : results.current?.querySelector<HTMLButtonElement>(
          `button[data-readme-trigger="${repositoryId}"]`,
        );

    // Keep the invoking row in place when the list changes width.
    if (trigger) {
      const offset = trigger.getBoundingClientRect().top - top;
      if (offset) window.scrollBy({ top: offset, behavior: "instant" });
    } else if (!preview) {
      window.scrollTo({ top: scrollY, behavior: "instant" });
    }

    if (preview) return;
    invocation.current = null;
    (trigger ?? results.current)?.focus({
      preventScroll: true,
    });
  }, [preview]);

  return (
    <div
      className={
        preview ? "grid gap-6 lg:grid-cols-2 lg:items-start" : undefined
      }
    >
      <section ref={results} tabIndex={-1} aria-label="Repository results">
        <p role="status" className="mb-3 text-sm text-muted tabular-nums">
          {items.length} {items.length === 1 ? "result" : "results"}
        </p>
        {items.length === 0 ? (
          <div className="rounded-xl border border-line p-6">
            <h2 className="text-xl">No matching repositories</h2>
            <p className="mt-2 text-sm text-muted">
              Change your search or clear filters to see more repositories.
            </p>
          </div>
        ) : (
          <RepositoryList
            items={items}
            previewId={preview?.id}
            onPreview={openPreview}
          />
        )}
      </section>
      {preview && (
        <ReadmePreview
          key={preview.id}
          repository={preview}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  );
}
