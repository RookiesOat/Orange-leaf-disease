import { connection, NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireAdmin } from "@/lib/auth";
import { adminUserSelect, toAdminUser } from "@/lib/admin";
import { jsonError, readJson, serverError } from "@/lib/api";
import { parseUserInput } from "@/lib/validation";
import { Prisma } from "@/lib/generated/prisma/client";


export async function GET(req: NextRequest) {
  await connection();
  try {
    const { error } = await requireAdmin(req);
    if (error) return error;
    const users = await prisma.user.findMany({
      orderBy: [{ role: "desc" }, { createdAt: "asc" }],
      select: adminUserSelect,
    });
    return NextResponse.json(users.map(toAdminUser));
  } catch (err) {
    return serverError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { error } = await requireAdmin(req);
    if (error) return error;
    const body = await readJson(req);
    if (!body) return jsonError("badRequest", 400);
    const [input, code] = parseUserInput(body, { allowRole: true });
    if (!input) return jsonError(code, 400);

    const user = await prisma.user.create({
      data: {
        username: input.username!,
        passwordHash: await hashPassword(input.password!),
        fullName: input.fullName!,
        farmName: input.farmName ?? null,
        role: input.role ?? "USER",
      },
      select: adminUserSelect,
    });
    return NextResponse.json(toAdminUser(user), { status: 201 });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return jsonError("user.taken", 409);
    }
    return serverError(err);
  }
}
