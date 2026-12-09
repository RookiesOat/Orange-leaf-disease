import "server-only";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { ScanStats, TopResult } from "@/lib/types";

export const diseaseBriefSelect = {
  label: true,
  nameTh: true,
  nameEn: true,
  category: true,
  severity: true,
  severityEn: true,
} as const;

export const scanUserSelect = { id: true, username: true, fullName: true, farmName: true } as const;

/** Counts per label + healthy/disease/unknown split for the given filter. */
export async function scanStats(where: Prisma.ScanHistoryWhereInput): Promise<ScanStats> {
  const [groups, diseases] = await Promise.all([
    prisma.scanHistory.groupBy({ by: ["diseaseLabel"], where, _count: { _all: true } }),
    prisma.disease.findMany({ select: { label: true, category: true } }),
  ]);
  const categoryOf = new Map(diseases.map((d) => [d.label, d.category]));
  const stats: ScanStats = { total: 0, healthy: 0, disease: 0, unknown: 0, byLabel: [] };
  for (const g of groups) {
    const n = g._count._all;
    stats.total += n;
    const cat = categoryOf.get(g.diseaseLabel);
    if (cat === "HEALTHY") stats.healthy += n;
    else if (cat === "DISEASE") stats.disease += n;
    else stats.unknown += n;
    stats.byLabel.push({ label: g.diseaseLabel, count: n });
  }
  stats.byLabel.sort((a, b) => b.count - a.count);
  return stats;
}

export function isTopResults(v: unknown): v is TopResult[] {
  return (
    Array.isArray(v) &&
    v.length > 0 &&
    v.length <= 3 &&
    v.every(
      (r) =>
        r &&
        typeof r === "object" &&
        typeof (r as TopResult).label === "string" &&
        typeof (r as TopResult).value === "number",
    )
  );
}

export function parseLimit(raw: string | null, fallback = 100, max = 500) {
  return Math.min(Math.max(Number(raw) || fallback, 1), max);
}
