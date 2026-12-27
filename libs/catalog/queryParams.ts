import { parseAsString, parseAsStringLiteral } from "nuqs/server";

import { DEFAULT_CATALOG_QUERY } from "./defaults";

export const catalogQueryParsers = {
  q: parseAsString.withDefault(DEFAULT_CATALOG_QUERY.q),
  language: parseAsString.withDefault(DEFAULT_CATALOG_QUERY.language),
  fork: parseAsStringLiteral(["all", "exclude", "only"]).withDefault(
    DEFAULT_CATALOG_QUERY.fork,
  ),
  sort: parseAsStringLiteral(["updated", "name"]).withDefault(
    DEFAULT_CATALOG_QUERY.sort,
  ),
};
