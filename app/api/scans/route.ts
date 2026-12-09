import { connection, NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError, serverError } from "@/lib/api";

const diseaseSelect = { label: true, nameTh: true, category: true, severity: true } as const;

// GET /api/scans?label=canker_leaf&limit=100
export async function GET(request: NextRequest) {
  await connection();
  try {
    const params = request.nextUrl.searchParams;
    const label = params.get("label") || undefined;
    const limit = Math.min(Math.max(Number(params.get("limit")) || 100, 1), 500);
    const scans = await prisma.scanHistory.findMany({
      where: label ? { diseaseLabel: label } : undefined,
      orderBy: { createdAt: "desc" },
      take: limit,
      include: { disease: { select: diseaseSelect } },
    });
    return NextResponse.json(scans);
  } catch (err) {
    return serverError(err);
  }
}

type TopResult = { label: string; value: number };

function isTopResults(v: unknown): v is TopResult[] {
  return (
    Array.isArray(v) &&
    v.length > 0 &&
    v.length <= 3 &&
    v.every(
      (r) =>
        r && typeof r === "object" &&
        typeof (r as TopResult).label === "string" &&
        typeof (r as TopResult).value === "number",
    )
  );
}

// POST /api/scans  { diseaseLabel, confidence, topResults, note? }
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("รูปแบบข้อมูลไม่ถูกต้อง", 400);
  }
  const { diseaseLabel, confidence, topResults, note } = (body ?? {}) as Record<string, unknown>;

  if (typeof diseaseLabel !== "string" || !diseaseLabel) return jsonError("ต้องระบุ diseaseLabel", 400);
  if (typeof confidence !== "number" || !Number.isFinite(confidence) || confidence < 0 || confidence > 1)
    return jsonError("confidence ต้องเป็นตัวเลข 0–1", 400);
  if (!isTopResults(topResults)) return jsonError("topResults ต้องเป็นอาร์เรย์ 1–3 รายการ", 400);
  if (note != null && (typeof note !== "string" || note.length > 500))
    return jsonError("บันทึกต้องเป็นข้อความไม่เกิน 500 ตัวอักษร", 400);

  try {
    const exists = await prisma.disease.findUnique({ where: { label: diseaseLabel }, select: { id: true } });
    if (!exists) return jsonError(`ไม่พบคลาส "${diseaseLabel}" ในฐานข้อมูล`, 400);

    const scan = await prisma.scanHistory.create({
      data: {
        diseaseLabel,
        confidence,
        topResults: topResults.map(({ label, value }) => ({ label, value })),
        note: typeof note === "string" && note.trim() ? note.trim() : null,
      },
      include: { disease: { select: diseaseSelect } },
    });
    return NextResponse.json(scan, { status: 201 });
  } catch (err) {
    return serverError(err);
  }
}
