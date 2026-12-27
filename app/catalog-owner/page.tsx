import { unstable_cache } from "next/cache";

import { CatalogLoadError, loadCatalog } from "@/libs/catalog/loadCatalog";
import { ownerLoginSchema } from "@/libs/catalog/ownerLogin";

import { CatalogContent } from "../components/explorer/CatalogContent";
import { CatalogPage } from "../components/explorer/CatalogPage";

const cachedCatalog = unstable_cache(loadCatalog, ["owner-catalog"], {
  revalidate: 3600,
});

export default async function OwnerPage({
  searchParams,
}: {
  searchParams: Promise<{ user?: string | string[] }>;
}) {
  const user = (await searchParams).user;
  const login = typeof user === "string" ? user.trim() : "";

  if (!login) return <OwnerError login="" message="Enter a GitHub username." />;
  const parsedLogin = ownerLoginSchema.safeParse(login);
  if (!parsedLogin.success) {
    return (
      <OwnerError login={login} message="Enter a valid GitHub username." />
    );
  }

  try {
    const catalog = await (process.env.NODE_ENV === "development"
      ? loadCatalog(parsedLogin.data.toLowerCase())
      : cachedCatalog(parsedLogin.data.toLowerCase()));
    return <CatalogContent {...catalog} />;
  } catch (error) {
    if (!(error instanceof CatalogLoadError)) throw error;
    const message =
      error.code === "not_found"
        ? "GitHub user not found. Check the username and try again."
        : error.code === "rate_limited"
          ? "GitHub API rate limit exceeded. Please try again later."
          : "Could not load the GitHub catalog. Please try again.";
    return <OwnerError login={login} message={message} />;
  }
}

function OwnerError({ login, message }: { login: string; message: string }) {
  return (
    <CatalogPage owner={null} selectedLogin={login}>
      <div role="alert" className="rounded-xl border border-line p-6">
        <h2 className="text-xl">Could not load repositories</h2>
        <p className="mt-2 text-sm text-muted">{message}</p>
      </div>
    </CatalogPage>
  );
}
