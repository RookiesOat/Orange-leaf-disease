import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, setSessionCookie, userSelect } from "@/lib/auth";
import { jsonError, readJson, serverError } from "@/lib/api";
import { parseUserInput } from "@/lib/validation";
import { Prisma } from "@/lib/generated/prisma/client";

export async function POST(req: NextRequest) {
  const body = await readJson(req);
  if (!body) return jsonError("badRequest", 400);
  // Self-registration is always USER; role in the body is rejected.
  const [input, code] = parseUserInput(body);
  if (!input) return jsonError(code, 400);

  try {
    const user = await prisma.user.create({
      data: {
        username: input.username!,
        passwordHash: await hashPassword(input.password!),
        fullName: input.fullName!,
        farmName: input.farmName ?? null,
        role: "USER",
      },
      select: userSelect,
    });
    const res = NextResponse.json({ user }, { status: 201 });
    await setSessionCookie(res, req, user.id);
    return res;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return jsonError("user.taken", 409);
    }
    return serverError(err);
  }
}
