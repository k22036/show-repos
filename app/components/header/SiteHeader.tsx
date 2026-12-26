import type { CatalogOwner } from "@/libs/catalog/types";

export function SiteHeader({ owner }: { owner: CatalogOwner }) {
  return (
    <header className="border-b border-line">
      <div className="catalog-shell flex min-h-16 flex-wrap items-center gap-x-3 gap-y-1">
        <p
          className="min-w-0 grow basis-24 truncate font-serif text-xl"
          title={owner.login}
        >
          @{owner.login}
        </p>
        <nav
          aria-label="Profile links"
          className="flex max-w-full shrink-0 flex-wrap gap-1 text-sm font-medium text-accent"
        >
          {owner.login.toLowerCase() === "k22036" && (
            <a
              className="flex min-h-12 items-center rounded-full px-3 hover:bg-highlight"
              href="https://k22036.github.io/portfolio/"
            >
              Portfolio
            </a>
          )}
          <a
            aria-label={`GitHub profile for ${owner.login}`}
            className="flex min-h-12 items-center rounded-full bg-highlight px-3 underline-offset-4 hover:underline"
            href={owner.url}
          >
            GitHub
          </a>
        </nav>
      </div>
    </header>
  );
}
