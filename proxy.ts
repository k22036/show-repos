import { type NextRequest, NextResponse } from "next/server";

import { DEFAULT_CATALOG_OWNER } from "@/libs/catalog/defaults";

export function proxy(request: NextRequest) {
  const logins = request.nextUrl.searchParams.getAll("user");
  if (
    logins.length === 0 ||
    (logins.length === 1 &&
      logins[0].trim().toLowerCase() ===
        DEFAULT_CATALOG_OWNER.login.toLowerCase())
  ) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = "/catalog-owner";
  return NextResponse.rewrite(url);
}

export const config = { matcher: "/" };
