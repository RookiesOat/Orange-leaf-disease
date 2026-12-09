import "server-only";
import { prisma } from "@/lib/prisma";
import { DEFAULT_AI_SETTINGS, type AdminAiSettingsDTO, type AiSettings } from "@/lib/ai-settings";

export const SETTINGS_ID = 1;

const select = {
  minConfidence: true,
  maxUnknownScore: true,
  colorGatekeeperEnabled: true,
  updatedAt: true,
  updatedBy: { select: { fullName: true, username: true } },
} as const;

type Row = {
  minConfidence: number;
  maxUnknownScore: number;
  colorGatekeeperEnabled: boolean;
  updatedAt: Date;
  updatedBy: { fullName: string; username: string } | null;
};

const toDTO = (row: Row | null): AdminAiSettingsDTO =>
  row
    ? {
        minConfidence: row.minConfidence,
        maxUnknownScore: row.maxUnknownScore,
        colorGatekeeperEnabled: row.colorGatekeeperEnabled,
        updatedAt: row.updatedAt.toISOString(),
        updatedBy: row.updatedBy,
      }
    : { ...DEFAULT_AI_SETTINGS, updatedAt: null, updatedBy: null };

/** Current settings incl. who changed them last; defaults when the row does not exist yet. */
export async function getAppSettings(): Promise<AdminAiSettingsDTO> {
  return toDTO(await prisma.appSettings.findUnique({ where: { id: SETTINGS_ID }, select }));
}

/** Upsert so saving works even before `db seed` created the row. */
export async function saveAppSettings(values: Partial<AiSettings>, adminId: string): Promise<AdminAiSettingsDTO> {
  const row = await prisma.appSettings.upsert({
    where: { id: SETTINGS_ID },
    update: { ...values, updatedById: adminId },
    create: { ...DEFAULT_AI_SETTINGS, ...values, id: SETTINGS_ID, updatedById: adminId },
    select,
  });
  return toDTO(row);
}
