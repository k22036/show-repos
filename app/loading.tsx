import { CatalogPage } from "./components/explorer/CatalogPage";

export default function Loading() {
  return (
    <CatalogPage owner={null}>
      <div className="rounded-xl border border-line p-6">
        <p role="status" className="text-sm text-muted">
          Loading repositories…
        </p>
        <div
          aria-hidden="true"
          className="mt-6 grid gap-4 motion-safe:animate-pulse"
        >
          <div className="h-4 w-2/3 rounded-sm bg-highlight" />
          <div className="h-4 w-1/2 rounded-sm bg-highlight" />
          <div className="h-4 w-3/5 rounded-sm bg-highlight" />
        </div>
      </div>
    </CatalogPage>
  );
}
