import { connection, NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { jsonError, readJson, serverError } from "@/lib/api";
import { parseAiSettingsInput } from "@/lib/ai-settings";
import { getAppSettings, saveAppSettings } from "@/lib/app-settings";

// GET (admin) → settings + updatedBy { fullName, username }
export async function GET(req: NextRequest) {
  await connection();
  try {
    const { error } = await requireAdmin(req);
    if (error) return error;
    return NextResponse.json(await getAppSettings());
  } catch (err) {
    return serverError(err);
  }
}

// PATCH (admin) { minConfidence?, maxUnknownScore?, colorGatekeeperEnabled? }
// Ranges: minConfidence 0.50–0.95, maxUnknownScore 0.01–0.30 (rounded to 0.01).
export async function PATCH(req: NextRequest) {
  try {
    const { user, error } = await requireAdmin(req);
    if (error) return error;
    const body = await readJson(req);
    if (!body) return jsonError("badRequest", 400);
    const [values, code] = parseAiSettingsInput(body);
    if (!values) return jsonError(code, 400);
    return NextResponse.json(await saveAppSettings(values, user.id));
  } catch (err) {
    return serverError(err);
  }
}
