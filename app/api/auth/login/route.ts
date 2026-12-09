import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { setSessionCookie, userSelect, verifyPassword } from "@/lib/auth";
import { jsonError, readJson, serverError } from "@/lib/api";

// Valid bcrypt hash used to keep timing similar when the username does not exist.
const DUMMY_HASH = "$2b$10$0f7afo.mggujpBZuIv88meF3kLVlq0hqBqBrHJEblODBNtOIp/y6a";

export async function POST(req: NextRequest) {
  const body = await readJson(req);
  const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!username || !password) return jsonError("auth.missing", 400);

  try {
    const found = await prisma.user.findUnique({
      where: { username },
      select: { ...userSelect, passwordHash: true },
    });
    const ok = await verifyPassword(password, found?.passwordHash ?? DUMMY_HASH);
    if (!found || !ok) return jsonError("auth.invalid", 401);

    const { passwordHash: _omit, ...user } = found;
    void _omit;
    const res = NextResponse.json({ user });
    await setSessionCookie(res, req, user.id);
    return res;
  } catch (err) {
    return serverError(err);
  }
}
