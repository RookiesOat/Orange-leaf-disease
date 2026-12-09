import { connection, NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { jsonError, readJson, serverError } from "@/lib/api";
import { diseaseBriefSelect, isTopResults, parseLimit, scanStats } from "@/lib/scans";

// GET /api/scans?label=canker_leaf&limit=100 → the logged-in user's own scans + stats
export async function GET(req: NextRequest) {
  await connection();
  try {
    const { user, error } = await requireUser(req);
    if (error) return error;

    const params = req.nextUrl.searchParams;
    const label = params.get("label") || undefined;
    const [items, stats] = await Promise.all([
      prisma.scanHistory.findMany({
        where: { userId: user.id, ...(label ? { diseaseLabel: label } : {}) },
        orderBy: { createdAt: "desc" },
        take: parseLimit(params.get("limit")),
        include: { disease: { select: diseaseBriefSelect } },
      }),
      scanStats({ userId: user.id }), // garden summary ignores the label filter
    ]);
    return NextResponse.json({ items, stats });
  } catch (err) {
    return serverError(err);
  }
}

// POST /api/scans { diseaseLabel, confidence, topResults, note? } — members only
export async function POST(req: NextRequest) {
  try {
    const { user, error } = await requireUser(req);
    if (error) return error;

    const body = await readJson(req);
    if (!body) return jsonError("badRequest", 400);
    const { diseaseLabel, confidence, topResults, note } = body;

    if (typeof diseaseLabel !== "string" || !diseaseLabel) return jsonError("scan.label", 400);
    if (typeof confidence !== "number" || !Number.isFinite(confidence) || confidence < 0 || confidence > 1)
      return jsonError("scan.confidence", 400);
    if (!isTopResults(topResults)) return jsonError("scan.topResults", 400);
    if (note != null && (typeof note !== "string" || note.length > 500)) return jsonError("scan.note", 400);

    const exists = await prisma.disease.findUnique({ where: { label: diseaseLabel }, select: { id: true } });
    if (!exists) return jsonError("scan.label", 400);

    const scan = await prisma.scanHistory.create({
      data: {
        diseaseLabel,
        confidence,
        userId: user.id,
        topResults: topResults.map(({ label, value }) => ({ label, value })),
        note: typeof note === "string" && note.trim() ? note.trim() : null,
      },
      include: { disease: { select: diseaseBriefSelect } },
    });
    return NextResponse.json(scan, { status: 201 });
  } catch (err) {
    return serverError(err);
  }
}
