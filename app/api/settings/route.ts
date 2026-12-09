import { connection, NextResponse } from "next/server";
import { serverError } from "@/lib/api";
import { getAppSettings } from "@/lib/app-settings";

// GET /api/settings (public) → { minConfidence, maxUnknownScore, colorGatekeeperEnabled, updatedAt }
// Defaults 0.85 / 0.05 / true when no row exists yet. Never exposes who changed it.
export async function GET() {
  await connection();
  try {
    const { minConfidence, maxUnknownScore, colorGatekeeperEnabled, updatedAt } = await getAppSettings();
    return NextResponse.json(
      { minConfidence, maxUnknownScore, colorGatekeeperEnabled, updatedAt },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return serverError(err);
  }
}
