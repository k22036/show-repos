import { useQueryStates } from "nuqs";

import { catalogQueryParsers } from "@/libs/catalog/queryParams";

/** Use under the Next.js App Router NuqsAdapter and a Suspense boundary. */
export function useCatalogQuery() {
  const [query, setQuery] = useQueryStates(catalogQueryParsers, {
    clearOnDefault: true,
    history: "replace",
    scroll: false,
    shallow: true,
  });

  return { query, setQuery };
}
