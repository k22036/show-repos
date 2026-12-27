import Link from "next/link";

import { DEFAULT_CATALOG_OWNER } from "@/libs/catalog/defaults";

export function OwnerSelector({ login }: { login: string }) {
  return (
    <form
      action="/"
      className="mt-6 rounded-xl border border-line p-4 min-[600px]:p-6"
    >
      <label htmlFor="catalog-owner" className="block text-sm font-medium">
        GitHub username
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        <input
          id="catalog-owner"
          name="user"
          type="text"
          defaultValue={login}
          required
          maxLength={255}
          autoComplete="off"
          className="min-h-12 min-w-0 grow rounded-lg border border-line bg-canvas px-4"
        />
        <button
          className="min-h-12 rounded-full bg-accent px-5 text-sm font-medium text-canvas hover:opacity-90"
          type="submit"
        >
          View repositories
        </button>
      </div>
      {login.toLowerCase() !== DEFAULT_CATALOG_OWNER.login.toLowerCase() && (
        <Link
          className="mt-3 inline-block text-sm text-accent underline underline-offset-4"
          href="/"
        >
          Back to {DEFAULT_CATALOG_OWNER.login}
        </Link>
      )}
    </form>
  );
}
