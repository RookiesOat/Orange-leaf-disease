import { connection, NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { serverError } from "@/lib/api";
import { diseaseBriefSelect, parseLimit, scanStats, scanUserSelect } from "@/lib/scans";
import type { Prisma } from "@/lib/generated/prisma/client";

/**
 * GET /api/admin/scans?userId=&label=&limit=
 *   userId: a user id, or "guest" for scans with no owner (saved before accounts existed)
 * GET /api/admin/scans?format=csv&userId=&label=   → CSV download (UTF-8 with BOM for Excel)
 */
export async function GET(req: NextRequest) {
  await connection();
  try {
    const { error } = await requireAdmin(req);
    if (error) return error;

    const params = req.nextUrl.searchParams;
    const userId = params.get("userId") || undefined;
    const label = params.get("label") || undefined;
    const userWhere: Prisma.ScanHistoryWhereInput =
      userId === "guest" ? { userId: null } : userId ? { userId } : {};
    const where: Prisma.ScanHistoryWhereInput = { ...userWhere, ...(label ? { diseaseLabel: label } : {}) };

    if (params.get("format") === "csv") return csvResponse(where);

    const [items, stats, filteredTotal] = await Promise.all([
      prisma.scanHistory.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: parseLimit(params.get("limit"), 200, 1000),
        include: { disease: { select: diseaseBriefSelect }, user: { select: scanUserSelect } },
      }),
      scanStats(userWhere), // disease breakdown for the selected user (or everyone)
      prisma.scanHistory.count({ where }),
    ]);
    return NextResponse.json({ items, stats, filteredTotal });
  } catch (err) {
    return serverError(err);
  }
}

async function csvResponse(where: Prisma.ScanHistoryWhereInput) {
  const rows = await prisma.scanHistory.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 50_000,
    include: {
      disease: { select: { nameTh: true, nameEn: true, category: true } },
      user: { select: { username: true, fullName: true, farmName: true } },
    },
  });

  const header = [
    "scan_id", "created_at", "username", "full_name", "farm_name", "label",
    "name_th", "name_en", "category", "confidence", "top2_label", "top2_confidence",
    "top3_label", "top3_confidence", "note",
  ];
  const lines = [header.join(",")];
  for (const r of rows) {
    const top = Array.isArray(r.topResults) ? (r.topResults as { label: string; value: number }[]) : [];
    lines.push(
      [
        r.id, r.createdAt.toISOString(), r.user?.username ?? "", r.user?.fullName ?? "", r.user?.farmName ?? "",
        r.diseaseLabel, r.disease.nameTh, r.disease.nameEn, r.disease.category, r.confidence.toFixed(4),
        top[1]?.label ?? "", top[1]?.value?.toFixed(4) ?? "", top[2]?.label ?? "", top[2]?.value?.toFixed(4) ?? "",
        r.note ?? "",
      ].map(csvCell).join(","),
    );
  }
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="somdee-scans-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

/** Quote for CSV and neutralise spreadsheet formula injection (=, +, -, @ at start). */
function csvCell(v: string) {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}
