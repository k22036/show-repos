"use client";

import {
  lazy,
  Suspense,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from "react";

import type { Repository } from "@/libs/catalog/types";

import { isComposing } from "../search/useSearchShortcut";
import { useReadme } from "./useReadme";

const ReadmeMarkdown = lazy(() => import("./ReadmeMarkdown"));
const wideView = "(min-width: 64rem)";

function subscribeToViewport(onChange: () => void) {
  const media = window.matchMedia(wideView);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function hasRoomForTwoPanes() {
  return window.matchMedia(wideView).matches;
}

export function ReadmePreview({
  repository,
  onClose,
}: {
  repository: Repository;
  onClose: () => void;
}) {
  const wide = useSyncExternalStore(
    subscribeToViewport,
    hasRoomForTwoPanes,
    () => false,
  );
  const state = useReadme(repository.fullName);
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const modal = wide ? null : dialog.current;
    modal?.showModal();
    closeButton.current?.focus({ preventScroll: true });
    return () => modal?.close();
  }, [wide]);

  useEffect(() => {
    if (!wide) return undefined;

    function closeOnEscape(event: KeyboardEvent) {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !isComposing(event)
      ) {
        event.preventDefault();
        onClose();
      }
    }
    // Close the preview before the catalog's search field can clear its query.
    window.addEventListener("keydown", closeOnEscape, true);
    return () => window.removeEventListener("keydown", closeOnEscape, true);
  }, [wide, onClose]);

  const originalUrl =
    state.status === "ready"
      ? state.readme.url
      : new URL("#readme", repository.url).href;
  const loading = <p role="status">Loading README…</p>;
  const content = (
    <>
      <div className="border-b border-line px-5 py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id={titleId} className="text-xl font-semibold wrap-anywhere">
              {repository.name} README
            </h2>
            <a
              className="mt-2 inline-block text-sm font-medium text-accent underline underline-offset-4"
              href={originalUrl}
              target="_blank"
              rel="noreferrer"
            >
              View README on GitHub
            </a>
          </div>
          <button
            ref={closeButton}
            type="button"
            aria-label="Close README preview"
            className="button-outlined shrink-0 text-sm"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>
      <div className="overflow-auto overscroll-contain p-5 text-sm">
        {state.status === "loading" && loading}
        {state.status === "missing" && (
          <p role="status">This repository has no available README.</p>
        )}
        {state.status === "error" && (
          <p role="alert">
            Could not load this README. Please try again later.
          </p>
        )}
        {state.status === "ready" && (
          <Suspense fallback={loading}>
            <ReadmeMarkdown {...state.readme} />
          </Suspense>
        )}
      </div>
    </>
  );

  if (wide) {
    return (
      <aside
        aria-labelledby={titleId}
        className="sticky top-4 flex max-h-[calc(100dvh-2rem)] min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-canvas"
      >
        {content}
      </aside>
    );
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className="readme-dialog fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none flex-col overflow-hidden bg-canvas text-ink open:flex"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      {content}
    </dialog>
  );
}
