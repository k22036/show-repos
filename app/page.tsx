import { loadCatalog } from "@/libs/catalog/loadCatalog";

import Repos from "./components/Repos";
import UserInfo from "./components/UserInfo";

export const revalidate = 3600;

export default async function Home() {
  const { owner, items } = await loadCatalog("k22036");
  const repositories = items.toSorted((a, b) =>
    (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""),
  );

  return (
    <div className="container mx-auto p-5">
      <div className="mb-6 text-3xl font-bold">Hello GitHub</div>
      <UserInfo owner={owner} />
      <Repos items={repositories} />
    </div>
  );
}
