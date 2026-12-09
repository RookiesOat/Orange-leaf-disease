import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError, serverError } from "@/lib/api";
import { Prisma } from "@/lib/generated/prisma/client";

export async function DELETE(_req: NextRequest, ctx: RouteContext<"/api/scans/[id]">) {
  const { id } = await ctx.params;
  try {
    await prisma.scanHistory.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
      return jsonError("ไม่พบรายการนี้", 404);
    }
    return serverError(err);
  }
}
