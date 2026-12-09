import { NextResponse } from "next/server";

/**
 * API errors carry a stable code (e.g. "auth.invalid") that the client translates
 * via lib/i18n.ts (`err.<code>`), so responses stay language-neutral.
 */
export function jsonError(code: string, status: number, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: code, ...extra }, { status });
}

/** Logs the real error server-side and returns a safe error code for the client. */
export function serverError(err: unknown) {
  console.error(err);
  const code = (err as { code?: unknown })?.code;
  const msg = err instanceof Error ? err.message : String(err);

  if (code === "P2021" || code === "P2022") return jsonError("db.notReady", 503);
  if (code === "P1001" || /ECONNREFUSED|ENOTFOUND|ETIMEDOUT|Can't reach database/i.test(msg)) {
    return jsonError("db.unreachable", 503);
  }
  return jsonError("server", 500);
}

export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await req.json();
    return body && typeof body === "object" && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}
