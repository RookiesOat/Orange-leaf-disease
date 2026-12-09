import { connection, NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { serverError } from "@/lib/api";

export async function GET(req: NextRequest) {
  await connection();
  const demoLogin = process.env.DEMO_LOGIN === "1";
  try {
    const user = await getSessionUser(req);
    return NextResponse.json({ user, demoLogin }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return serverError(err);
  }
}
