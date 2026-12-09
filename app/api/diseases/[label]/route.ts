import { connection, NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError, serverError } from "@/lib/api";

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/diseases/[label]">) {
  await connection();
  try {
    const { label } = await ctx.params;
    const disease = await prisma.disease.findUnique({ where: { label: decodeURIComponent(label) } });
    if (!disease) return jsonError("ไม่พบข้อมูลโรคนี้", 404);
    return NextResponse.json(disease);
  } catch (err) {
    return serverError(err);
  }
}
