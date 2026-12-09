import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { setSessionCookie, userSelect } from "@/lib/auth";
import { jsonError, readJson, serverError } from "@/lib/api";

// One-click login for contest judges. Only the seeded demo accounts, and only when DEMO_LOGIN=1.
const DEMO_ACCOUNTS = ["farmer1", "admin"] as const;

export async function POST(req: NextRequest) {
  if (process.env.DEMO_LOGIN !== "1") return jsonError("auth.demoDisabled", 403);
  const body = await readJson(req);
  const account = body?.account;
  if (typeof account !== "string" || !(DEMO_ACCOUNTS as readonly string[]).includes(account)) {
    return jsonError("auth.demoUnknown", 400);
  }
  try {
    const user = await prisma.user.findUnique({ where: { username: account }, select: userSelect });
    if (!user) return jsonError("auth.demoMissing", 404);
    const res = NextResponse.json({ user });
    await setSessionCookie(res, req, user.id);
    return res;
  } catch (err) {
    return serverError(err);
  }
}
