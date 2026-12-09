"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, RefreshCw, Trash2 } from "lucide-react";
import type { DiseaseDTO, ScanDTO } from "@/lib/types";
import { asCategory, categoryBadge, formatThaiDate, pct } from "@/lib/ui";

export default function HistoryList() {
  const [diseases, setDiseases] = useState<DiseaseDTO[]>([]);
  const [filter, setFilter] = useState<string>("");
  const [scans, setScans] = useState<ScanDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/diseases")
      .then((r) => (r.ok ? r.json() : []))
      .then(setDiseases)
      .catch(() => {});
  }, []);

  const load = useCallback((label: string) => {
    const qs = label ? `?label=${encodeURIComponent(label)}` : "";
    return fetch(`/api/scans${qs}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error ?? "โหลดประวัติไม่สำเร็จ");
        setError(null);
        setScans(data as ScanDTO[]);
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : "โหลดประวัติไม่สำเร็จ");
        setScans([]);
      });
  }, []);

  // Re-runs whenever the page becomes visible again (Activity re-creates effects).
  useEffect(() => {
    void load(filter);
  }, [filter, load]);

  const selectFilter = (label: string) => {
    if (label === filter) return;
    setScans(null);
    setFilter(label);
  };

  const refresh = () => {
    setScans(null);
    void load(filter);
  };

  const remove = async (scan: ScanDTO) => {
    if (!window.confirm(`ลบรายการ “${scan.disease.nameTh}” ใช่หรือไม่?`)) return;
    setDeleting(scan.id);
    try {
      const res = await fetch(`/api/scans/${scan.id}`, { method: "DELETE" });
      if (!res.ok && res.status !== 404) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? "ลบไม่สำเร็จ");
      }
      setScans((prev) => prev?.filter((s) => s.id !== scan.id) ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "ลบไม่สำเร็จ");
    } finally {
      setDeleting(null);
    }
  };

  const nameOf = (label: string) => diseases.find((d) => d.label === label)?.nameTh ?? label;

  return (
    <div className="flex flex-1 flex-col">
      {/* Filter chips */}
      <div className="sticky top-0 z-20 border-b border-leaf-100 bg-leaf-50/95 backdrop-blur">
        <div className="flex gap-2 overflow-x-auto px-4 py-3 [scrollbar-width:none]">
          <Chip active={filter === ""} onClick={() => selectFilter("")}>ทั้งหมด</Chip>
          {diseases.map((d) => (
            <Chip key={d.label} active={filter === d.label} onClick={() => selectFilter(d.label)}>
              {d.nameTh}
            </Chip>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between text-sm text-zinc-600">
          <span>{scans ? `${scans.length} รายการ` : "กำลังโหลด…"}</span>
          <button type="button" onClick={refresh} className="flex items-center gap-1 font-medium text-leaf-700">
            <RefreshCw className="h-4 w-4" /> รีเฟรช
          </button>
        </div>

        {error && (
          <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">{error}</p>
        )}

        {scans === null && (
          <div className="flex justify-center py-10 text-leaf-700">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        )}

        {scans?.length === 0 && !error && (
          <div className="rounded-2xl bg-white p-8 text-center ring-1 ring-leaf-100">
            <p className="font-semibold text-zinc-700">ยังไม่มีประวัติการตรวจ{filter && "ในหมวดนี้"}</p>
            <Link href="/" className="mt-3 inline-block rounded-xl bg-leaf-600 px-4 py-2 font-semibold text-white">
              ไปสแกนเลย
            </Link>
          </div>
        )}

        <ul className="flex flex-col gap-3">
          {scans?.map((s) => {
            const cat = asCategory(s.disease.category);
            return (
              <li key={s.id} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-leaf-100">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-bold text-leaf-900">{s.disease.nameTh}</h2>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${categoryBadge[cat]}`}>
                        {pct(s.confidence)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-500">{formatThaiDate(s.createdAt)}</p>
                    {s.note && <p className="mt-2 rounded-lg bg-citrus-50 px-2 py-1 text-sm text-citrus-700">{s.note}</p>}
                    {Array.isArray(s.topResults) && s.topResults.length > 1 && (
                      <p className="mt-2 text-xs text-zinc-500">
                        อันดับรอง:{" "}
                        {s.topResults
                          .slice(1)
                          .map((r) => `${nameOf(r.label)} ${pct(r.value)}`)
                          .join(" · ")}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(s)}
                    disabled={deleting === s.id}
                    aria-label="ลบรายการ"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-red-600 active:bg-red-50 disabled:opacity-50"
                  >
                    {deleting === s.id ? <Loader2 className="h-5 w-5 animate-spin" /> : <Trash2 className="h-5 w-5" />}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold ring-1 transition-colors ${
        active ? "bg-leaf-700 text-white ring-leaf-700" : "bg-white text-zinc-700 ring-zinc-200"
      }`}
    >
      {children}
    </button>
  );
}
