import type { CatalogOwner } from "@/libs/catalog/types";

export function SiteHeader({ owner }: { owner: CatalogOwner }) {
  return (
    <header className="border-b border-line">
      <div className="catalog-shell flex min-h-16 items-center justify-between gap-3">
        <p className="min-w-0 truncate font-serif text-xl" title={owner.login}>
          @{owner.login}
        </p>
        <nav
          aria-label="プロフィール関連"
          className="flex shrink-0 gap-1 text-sm font-medium text-accent"
        >
          {owner.login.toLowerCase() === "k22036" && (
            <a
              className="flex min-h-12 items-center rounded-full px-3 hover:bg-highlight"
              href="https://k22036.github.io/portfolio/"
            >
              ポートフォリオ
            </a>
          )}
          <a
            aria-label={`${owner.login} の GitHub プロフィール`}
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
