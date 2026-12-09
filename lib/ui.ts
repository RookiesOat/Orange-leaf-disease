import type { DiseaseCategory } from "@/lib/types";

export const categoryLabel: Record<DiseaseCategory, string> = {
  DISEASE: "โรค / ผิดปกติ",
  HEALTHY: "ปกติ",
  UNKNOWN: "ไม่ทราบ",
};

export const categoryBadge: Record<DiseaseCategory, string> = {
  DISEASE: "bg-red-100 text-red-800 ring-red-200",
  HEALTHY: "bg-leaf-100 text-leaf-800 ring-leaf-200",
  UNKNOWN: "bg-zinc-100 text-zinc-700 ring-zinc-200",
};

export function severityBadge(severity: string) {
  if (severity.includes("รุนแรง")) return "bg-red-600 text-white";
  if (severity.includes("เฝ้าระวัง")) return "bg-amber-400 text-amber-950";
  if (severity.includes("ปกติ")) return "bg-leaf-600 text-white";
  return "bg-zinc-200 text-zinc-700";
}

export function asCategory(v: string): DiseaseCategory {
  return v === "DISEASE" || v === "HEALTHY" ? v : "UNKNOWN";
}

export function pct(v: number) {
  return `${(v * 100).toFixed(1)}%`;
}

export function formatThaiDate(iso: string) {
  return new Intl.DateTimeFormat("th-TH", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}
