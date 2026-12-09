import "server-only";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import type { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/api";
import type { SessionUser } from "@/lib/types";

export const SESSION_COOKIE = "somdee_session";
const SESSION_DAYS = 7;

function secretKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET must be set to a random string of at least 32 characters");
  }
  return new TextEncoder().encode(secret);
}

export const hashPassword = (password: string) => bcrypt.hash(password, 10);
export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash);

export const userSelect = {
  id: true,
  username: true,
  fullName: true,
  farmName: true,
  role: true,
} as const;

/** Sign a session JWT and set it as an HttpOnly cookie on the response. */
export async function setSessionCookie(res: NextResponse, req: NextRequest, userId: string) {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secretKey());
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    // Secure only over HTTPS, so a contest laptop served over plain HTTP on the LAN still works.
    secure: isHttps(req),
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

/** Delete the session cookie with the same attributes it was set with (incl. Secure). */
export function clearSessionCookie(res: NextResponse, req: NextRequest) {
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", secure: isHttps(req), path: "/", maxAge: 0 });
}

/**
 * Did the *browser* use HTTPS? Behind a reverse proxy (IIS ARR, Cloudflare, nginx) Node on
 * port 3344 only sees plain HTTP, so HTTPS counts if ANY of these says so:
 *  - `X-Forwarded-Proto: https` (first hop; Cloudflare, nginx, IIS with the server variable set)
 *  - `Forwarded: proto=https` (RFC 7239)
 *  - `CF-Visitor: {"scheme":"https"}` (Cloudflare)
 *  - `X-ARR-SSL` (IIS Application Request Routing adds it for HTTPS requests)
 *  - the request's own protocol
 * "Any", not "first header wins": Next.js fills in `X-Forwarded-Proto: http` itself when the
 * proxy didn't send one, which must not hide the other headers. Plain HTTP on the LAN → no
 * Secure flag, so a contest laptop still works. A spoofed header can only make the cookie
 * stricter (Secure), never weaker, so trusting these is safe.
 */
export function isHttps(req: NextRequest) {
  const h = req.headers;
  const first = (v: string | null) => v?.split(",")[0].trim().toLowerCase() ?? "";
  return (
    first(h.get("x-forwarded-proto")) === "https" ||
    /(?:^|;)\s*proto="?https"?\s*(?:;|$)/.test(first(h.get("forwarded"))) ||
    /"scheme"\s*:\s*"https"/i.test(h.get("cf-visitor") ?? "") ||
    !!h.get("x-arr-ssl") ||
    req.nextUrl.protocol === "https:"
  );
}

/**
 * Current user from the session cookie, loaded fresh from the DB so role changes
 * and deleted accounts take effect immediately. Returns null when not logged in.
 */
export async function getSessionUser(req: NextRequest): Promise<SessionUser | null> {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  let userId: string | undefined;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    userId = payload.sub;
  } catch {
    return null;
  }
  if (!userId) return null;
  return prisma.user.findUnique({ where: { id: userId }, select: userSelect });
}

type Guard = { user: SessionUser; error?: never } | { user?: never; error: Response };

export async function requireUser(req: NextRequest): Promise<Guard> {
  const user = await getSessionUser(req);
  return user ? { user } : { error: jsonError("unauthorized", 401) };
}

export async function requireAdmin(req: NextRequest): Promise<Guard> {
  const user = await getSessionUser(req);
  if (!user) return { error: jsonError("unauthorized", 401) };
  if (user.role !== "ADMIN") return { error: jsonError("forbidden", 403) };
  return { user };
}
