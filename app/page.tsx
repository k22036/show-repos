import { DEFAULT_CATALOG_OWNER } from "@/libs/catalog/defaults";
import { loadCatalog } from "@/libs/catalog/loadCatalog";

import { CatalogContent } from "./components/explorer/CatalogContent";

export const revalidate = 3600;

export default async function Home() {
  const catalog = await loadCatalog(DEFAULT_CATALOG_OWNER.login);
  return <CatalogContent {...catalog} />;
}
