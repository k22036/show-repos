import { type NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  if (!request.nextUrl.searchParams.has("user")) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = "/catalog-owner";
  return NextResponse.rewrite(url);
}

export const config = { matcher: "/" };
