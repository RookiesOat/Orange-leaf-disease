// Global AI threshold settings shared by client and server (no Prisma / server-only imports).

export type AiSettings = {
  /** Top-1 confidence must be at least this to show a diagnosis (0.50–0.95). */
  minConfidence: number;
  /** "unknows" score at or above this hides the diagnosis (0.01–0.30). */
  maxUnknownScore: number;
  /** HSV colour check in lib/image-gatekeeper.ts. */
  colorGatekeeperEnabled: boolean;
};

export type AiSettingsDTO = AiSettings & { updatedAt: string | null };
export type AdminAiSettingsDTO = AiSettingsDTO & { updatedBy: { fullName: string; username: string } | null };

/** Used when the DB has no row yet or /api/settings cannot be loaded. Matches the Prisma defaults. */
export const DEFAULT_AI_SETTINGS: AiSettings = {
  minConfidence: 0.85,
  maxUnknownScore: 0.05,
  colorGatekeeperEnabled: true,
};

export const SETTINGS_RANGE = {
  minConfidence: { min: 0.5, max: 0.95 },
  maxUnknownScore: { min: 0.01, max: 0.3 },
} as const;

export type PresetKey = "flexible" | "standard" | "strict";
export const AI_PRESETS: Record<PresetKey, Pick<AiSettings, "minConfidence" | "maxUnknownScore">> = {
  flexible: { minConfidence: 0.7, maxUnknownScore: 0.15 },
  standard: { minConfidence: 0.85, maxUnknownScore: 0.05 },
  strict: { minConfidence: 0.9, maxUnknownScore: 0.03 },
};

/** Round to whole percent steps (0.01) so float noise never fails a range or equality check. */
export const roundPct = (v: number) => Math.round(v * 100) / 100;
export const pct = (v: number) => `${Math.round(v * 100)}%`;

export function presetOf(s: Pick<AiSettings, "minConfidence" | "maxUnknownScore">): PresetKey | null {
  for (const [key, p] of Object.entries(AI_PRESETS) as [PresetKey, AiSettings][]) {
    if (roundPct(p.minConfidence) === roundPct(s.minConfidence) && roundPct(p.maxUnknownScore) === roundPct(s.maxUnknownScore)) {
      return key;
    }
  }
  return null;
}

/**
 * Validate a (partial) settings body. Returns [values, null] or [null, errorCode].
 * Error codes: settings.minConfidence, settings.maxUnknownScore, settings.colorGatekeeper, badRequest.
 */
export function parseAiSettingsInput(body: Record<string, unknown>): [Partial<AiSettings>, null] | [null, string] {
  const out: Partial<AiSettings> = {};
  for (const key of ["minConfidence", "maxUnknownScore"] as const) {
    if (body[key] === undefined) continue;
    const v = body[key];
    const { min, max } = SETTINGS_RANGE[key];
    if (typeof v !== "number" || !Number.isFinite(v)) return [null, `settings.${key}`];
    const r = roundPct(v);
    if (r < min || r > max) return [null, `settings.${key}`];
    out[key] = r;
  }
  if (body.colorGatekeeperEnabled !== undefined) {
    if (typeof body.colorGatekeeperEnabled !== "boolean") return [null, "settings.colorGatekeeper"];
    out.colorGatekeeperEnabled = body.colorGatekeeperEnabled;
  }
  if (Object.keys(out).length === 0) return [null, "badRequest"];
  return [out, null];
}

/** Coerce whatever /api/settings returned into valid settings, falling back per field. */
export function sanitizeAiSettings(raw: unknown): AiSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const num = (key: "minConfidence" | "maxUnknownScore") => {
    const v = r[key];
    const { min, max } = SETTINGS_RANGE[key];
    return typeof v === "number" && v >= min && v <= max ? v : DEFAULT_AI_SETTINGS[key];
  };
  return {
    minConfidence: num("minConfidence"),
    maxUnknownScore: num("maxUnknownScore"),
    colorGatekeeperEnabled:
      typeof r.colorGatekeeperEnabled === "boolean" ? r.colorGatekeeperEnabled : DEFAULT_AI_SETTINGS.colorGatekeeperEnabled,
  };
}
