import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireAdmin } from "@/lib/auth";
import { jsonError, readJson, serverError } from "@/lib/api";
import { parseUserInput } from "@/lib/validation";
import { Prisma } from "@/lib/generated/prisma/client";
import { adminUserSelect, toAdminUser } from "@/lib/admin";

// PATCH { username?, fullName?, farmName?, role?, password? }  (password = reset)
export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/admin/users/[id]">) {
  const { id } = await ctx.params;
  try {
    const { user: me, error } = await requireAdmin(req);
    if (error) return error;
    const body = await readJson(req);
    if (!body) return jsonError("badRequest", 400);
    const [input, code] = parseUserInput(body, { partial: true, allowRole: true });
    if (!input) return jsonError(code, 400);

    // Don't let an admin lock themselves out by demoting their own account.
    if (id === me.id && input.role && input.role !== "ADMIN") return jsonError("user.selfDemote", 400);

    const { password, ...rest } = input;
    const user = await prisma.user.update({
      where: { id },
      data: { ...rest, ...(password ? { passwordHash: await hashPassword(password) } : {}) },
      select: adminUserSelect,
    });
    return NextResponse.json(toAdminUser(user));
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === "P2025") return jsonError("notFound", 404);
      if (err.code === "P2002") return jsonError("user.taken", 409);
    }
    return serverError(err);
  }
}

// DELETE — also deletes the user's scans (onDelete: Cascade). Admins cannot delete themselves.
export async function DELETE(req: NextRequest, ctx: RouteContext<"/api/admin/users/[id]">) {
  const { id } = await ctx.params;
  try {
    const { user: me, error } = await requireAdmin(req);
    if (error) return error;
    if (id === me.id) return jsonError("user.selfDelete", 400);
    await prisma.user.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
      return jsonError("notFound", 404);
    }
    return serverError(err);
  }
}
