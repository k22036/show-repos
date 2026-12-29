import { type NextRequest, NextResponse } from "next/server";

import { getReadme, readmeRepositorySchema } from "@/libs/github/readme";
import { httpStatus } from "@/libs/httpStatus";

const noStore = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const fullName = request.nextUrl.searchParams.get("repository") ?? "";
  const repository = readmeRepositorySchema.safeParse(fullName.split("/"));
  if (!repository.success) {
    return new NextResponse(null, {
      status: httpStatus.badRequest,
      headers: noStore,
    });
  }

  try {
    const readme = await getReadme(repository.data);
    if (!readme) {
      return new NextResponse(null, {
        status: httpStatus.notFound,
        headers: noStore,
      });
    }

    return NextResponse.json(readme, {
      headers: {
        "Cache-Control": "public, max-age=60",
        "CDN-Cache-Control":
          "public, max-age=60, stale-while-revalidate=30, stale-if-error=30",
      },
    });
  } catch {
    return new NextResponse(null, {
      status: httpStatus.badGateway,
      headers: noStore,
    });
  }
}
