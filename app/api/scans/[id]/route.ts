import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError, serverError } from "@/lib/api";

// Members delete their own scans; admins may delete any scan.
export async function DELETE(req: NextRequest, ctx: RouteContext<"/api/scans/[id]">) {
  const { id } = await ctx.params;
  try {
    const { user, error } = await requireUser(req);
    if (error) return error;

    const { count } = await prisma.scanHistory.deleteMany({
      where: user.role === "ADMIN" ? { id } : { id, userId: user.id },
    });
    if (count === 0) return jsonError("notFound", 404);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return serverError(err);
  }
}
