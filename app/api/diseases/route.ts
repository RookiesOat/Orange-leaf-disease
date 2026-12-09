import { connection, NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { serverError } from "@/lib/api";

// GET /api/diseases            → all classes
// GET /api/diseases?excludeUnknown=1 → without "unknows"
export async function GET(request: NextRequest) {
  await connection();
  try {
    const excludeUnknown = request.nextUrl.searchParams.get("excludeUnknown") === "1";
    const diseases = await prisma.disease.findMany({
      where: excludeUnknown ? { category: { not: "UNKNOWN" } } : undefined,
      orderBy: [{ category: "asc" }, { id: "asc" }],
    });
    return NextResponse.json(diseases);
  } catch (err) {
    return serverError(err);
  }
}
