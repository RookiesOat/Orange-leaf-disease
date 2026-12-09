import { NextResponse } from "next/server";

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

/** Logs the real error server-side and returns a safe message for the client. */
export function serverError(err: unknown) {
  console.error(err);
  const code = (err as { code?: unknown })?.code;
  const msg = err instanceof Error ? err.message : String(err);

  if (code === "P2021" || code === "P2022") {
    return jsonError("ฐานข้อมูลยังไม่ได้สร้างตาราง (ต้องรัน prisma db push และ db seed)", 503);
  }
  if (code === "P1001" || /ECONNREFUSED|ENOTFOUND|ETIMEDOUT|Can't reach database/i.test(msg)) {
    return jsonError("ไม่สามารถเชื่อมต่อฐานข้อมูลได้", 503);
  }
  return jsonError("เกิดข้อผิดพลาดภายในระบบ", 500);
}
