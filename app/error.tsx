"use client";

import { useTransition } from "react";

import { CatalogPage } from "./components/explorer/CatalogPage";

export default function CatalogError({ retry }: { retry: () => void }) {
  const [isRetrying, startTransition] = useTransition();

  return (
    <CatalogPage owner={null}>
      <div className="rounded-xl border border-line p-6">
        <div role="alert">
          <h2 className="text-xl">Could not load repositories</h2>
          <p className="mt-2 text-sm text-muted">
            The GitHub catalog is unavailable right now.
          </p>
        </div>
        <button
          type="button"
          className="mt-4 min-h-12 rounded-full bg-accent px-5 text-sm font-medium text-canvas hover:opacity-90 disabled:opacity-60"
          disabled={isRetrying}
          onClick={() => startTransition(retry)}
        >
          {isRetrying ? "Retrying…" : "Try again"}
        </button>
      </div>
    </CatalogPage>
  );
}
