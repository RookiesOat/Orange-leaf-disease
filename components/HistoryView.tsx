"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { History, Loader2, LogIn, RefreshCw, Trash2 } from "lucide-react";
import type { DiseaseDTO, ScanDTO, ScanStats } from "@/lib/types";
import { api } from "@/lib/fetcher";
import { diseaseText, formatDate } from "@/lib/i18n";
import { asCategory, categoryBadge, pct } from "@/lib/ui";
import PageHeader from "@/components/PageHeader";
import StatsSummary from "@/components/StatsSummary";
import { useI18n } from "@/components/providers/LanguageProvider";
import { useAuth } from "@/components/providers/AuthProvider";

type ScansResponse = { items: ScanDTO[]; stats: ScanStats };

export default function HistoryView() {
  const { t } = useI18n();
  const { user, loading } = useAuth();

  return (
    <>
      <PageHeader title={t("history.title")} subtitle={t("history.subtitle")} />
      {loading ? (
        <div className="flex justify-center py-16 text-leaf-700">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      ) : user ? (
        <MemberHistory userId={user.id} />
      ) : (
        <GuestPrompt />
      )}
    </>
  );
}

function GuestPrompt() {
  const { t } = useI18n();
  return (
    <div className="p-4">
      <div className="rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-leaf-100">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-citrus-100 text-citrus-700">
          <History className="h-7 w-7" />
        </span>
        <h2 className="mt-3 text-lg font-bold text-leaf-900">{t("history.guestTitle")}</h2>
        <p className="mt-2 leading-relaxed text-zinc-700">{t("history.guestText")}</p>
        <Link
          href="/login"
          className="mt-4 flex h-12 items-center justify-center gap-2 rounded-2xl bg-citrus-500 font-bold text-white shadow active:bg-citrus-600"
        >
          <LogIn className="h-5 w-5" /> {t("scan.guestSaveBtn")}
        </Link>
      </div>
    </div>
  );
}

function MemberHistory({ userId }: { userId: string }) {
  const { t, tErr, lang } = useI18n();
  const [diseases, setDiseases] = useState<DiseaseDTO[]>([]);
  const [filter, setFilter] = useState("");
  const [data, setData] = useState<ScansResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    api<DiseaseDTO[]>("/api/diseases")
      .then(setDiseases)
      .catch(() => {});
  }, []);

  const load = useCallback(
    (label: string) =>
      api<ScansResponse>(`/api/scans${label ? `?label=${encodeURIComponent(label)}` : ""}`)
        .then((d) => {
          setError(null);
          setData(d);
        })
        .catch((e: unknown) => {
          setError(e instanceof Error ? e.message : String(e));
          setData({ items: [], stats: { total: 0, healthy: 0, disease: 0, unknown: 0, byLabel: [] } });
        }),
    [],
  );

  // Re-runs when the page becomes visible again (Activity) or the user changes.
  useEffect(() => {
    void load(filter);
  }, [filter, load, userId]);

  const selectFilter = (label: string) => {
    if (label === filter) return;
    setData(null);
    setFilter(label);
  };

  const refresh = () => {
    setData(null);
    void load(filter);
  };

  const nameOf = (label: string) => {
    const d = diseases.find((x) => x.label === label);
    return d ? diseaseText(d, lang).name : label;
  };

  const remove = async (scan: ScanDTO) => {
    if (!window.confirm(t("history.deleteConfirm", { name: diseaseText(scan.disease, lang).name }))) return;
    setDeleting(scan.id);
    try {
      await api(`/api/scans/${scan.id}`, { method: "DELETE" }).catch((e) => {
        if (!(e instanceof Error && e.message === "notFound")) throw e;
      });
      void load(filter); // refresh list + stats
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setDeleting(null);
    }
  };

  const scans = data?.items ?? null;

  return (
    <div className="flex flex-1 flex-col">
      {/* Filter chips */}
      <div className="sticky top-0 z-20 border-b border-leaf-100 bg-leaf-50/95 backdrop-blur">
        <div className="flex gap-2 overflow-x-auto px-4 py-3 [scrollbar-width:none]">
          <Chip active={filter === ""} onClick={() => selectFilter("")}>
            {t("history.all")}
          </Chip>
          {diseases.map((d) => (
            <Chip key={d.label} active={filter === d.label} onClick={() => selectFilter(d.label)}>
              {diseaseText(d, lang).name}
            </Chip>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-3 p-4">
        {data && <StatsSummary stats={data.stats} title={t("history.summary")} />}

        <div className="flex items-center justify-between text-sm text-zinc-600">
          <span>{scans ? t("history.count", { n: scans.length }) : t("history.loading")}</span>
          <button type="button" onClick={refresh} className="flex items-center gap-1 font-medium text-leaf-700">
            <RefreshCw className="h-4 w-4" /> {t("history.refresh")}
          </button>
        </div>

        {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">{tErr(error)}</p>}

        {scans === null && (
          <div className="flex justify-center py-10 text-leaf-700">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        )}

        {scans?.length === 0 && !error && (
          <div className="rounded-2xl bg-white p-8 text-center ring-1 ring-leaf-100">
            <p className="font-semibold text-zinc-700">{t(filter ? "history.emptyFiltered" : "history.empty")}</p>
            <Link href="/" className="mt-3 inline-block rounded-xl bg-leaf-600 px-4 py-2 font-semibold text-white">
              {t("history.scanNow")}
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
                      <h2 className="font-bold text-leaf-900">{diseaseText(s.disease, lang).name}</h2>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${categoryBadge[cat]}`}>
                        {pct(s.confidence)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-500">{formatDate(lang, s.createdAt)}</p>
                    {s.note && <p className="mt-2 rounded-lg bg-citrus-50 px-2 py-1 text-sm text-citrus-700">{s.note}</p>}
                    {Array.isArray(s.topResults) && s.topResults.length > 1 && (
                      <p className="mt-2 text-xs text-zinc-500">
                        {t("history.secondary")}:{" "}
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
                    aria-label={t("history.delete")}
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

export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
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
