import type { DiseaseCategory } from "@/lib/types";

export const categoryBadge: Record<DiseaseCategory, string> = {
  DISEASE: "bg-red-100 text-red-800 ring-red-200",
  HEALTHY: "bg-leaf-100 text-leaf-800 ring-leaf-200",
  UNKNOWN: "bg-zinc-100 text-zinc-700 ring-zinc-200",
};

/** Colour by the Thai severity value (stable across languages). */
export function severityBadge(severityTh: string) {
  if (severityTh.includes("รุนแรง")) return "bg-red-600 text-white";
  if (severityTh.includes("เฝ้าระวัง")) return "bg-amber-400 text-amber-950";
  if (severityTh.includes("ปกติ")) return "bg-leaf-600 text-white";
  return "bg-zinc-200 text-zinc-700";
}

export function asCategory(v: string): DiseaseCategory {
  return v === "DISEASE" || v === "HEALTHY" ? v : "UNKNOWN";
}

export function pct(v: number) {
  return `${(v * 100).toFixed(1)}%`;
}

export const inputClass =
  "w-full rounded-xl border border-zinc-300 bg-white px-3 py-3 text-base outline-none focus:border-leaf-500 focus:ring-2 focus:ring-leaf-200";
