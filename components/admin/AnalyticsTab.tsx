"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import type { AdminUserDTO, DiseaseDTO, ScanDTO, ScanStats } from "@/lib/types";
import { api } from "@/lib/fetcher";
import { diseaseText, formatDate } from "@/lib/i18n";
import { asCategory, categoryBadge, pct } from "@/lib/ui";
import StatsSummary from "@/components/StatsSummary";
import BarList from "@/components/admin/BarList";
import { useI18n } from "@/components/providers/LanguageProvider";

type Resp = { items: ScanDTO[]; stats: ScanStats; filteredTotal: number };

const selectClass =
  "h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm outline-none focus:border-leaf-500 focus:ring-2 focus:ring-leaf-200";

export default function AnalyticsTab() {
  const { t, tErr, lang } = useI18n();
  const [users, setUsers] = useState<AdminUserDTO[]>([]);
  const [diseases, setDiseases] = useState<DiseaseDTO[]>([]);
  const [userId, setUserId] = useState("");
  const [label, setLabel] = useState("");
  const [data, setData] = useState<Resp | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<AdminUserDTO[]>("/api/admin/users").then(setUsers).catch(() => {});
    api<DiseaseDTO[]>("/api/diseases").then(setDiseases).catch(() => {});
  }, []);

  const query = useCallback(
    (format?: "csv") => {
      const p = new URLSearchParams();
      if (userId) p.set("userId", userId);
      if (label) p.set("label", label);
      if (format) p.set("format", format);
      const qs = p.toString();
      return `/api/admin/scans${qs ? `?${qs}` : ""}`;
    },
    [userId, label],
  );

  useEffect(() => {
    api<Resp>(query())
      .then((d) => {
        setError(null);
        setData(d);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [query]);

  const changeFilter = (setter: (v: string) => void) => (e: React.ChangeEvent<HTMLSelectElement>) => {
    setData(null);
    setter(e.target.value);
  };

  const nameOf = (l: string) => {
    const d = diseases.find((x) => x.label === l);
    return d ? diseaseText(d, lang).name : l;
  };

  const members = users.filter((u) => u.role === "USER").length;

  return (
    <div className="flex flex-col gap-4 p-4">
      {/* Filters: one row above the charts */}
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-zinc-600">{t("admin.filterUser")}</span>
          <select className={selectClass} value={userId} onChange={changeFilter(setUserId)}>
            <option value="">{t("admin.allUsers")}</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.fullName} (@{u.username})
              </option>
            ))}
            <option value="guest">{t("admin.guestScans")}</option>
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-zinc-600">{t("admin.filterLabel")}</span>
          <select className={selectClass} value={label} onChange={changeFilter(setLabel)}>
            <option value="">{t("admin.allLabels")}</option>
            {diseases.map((d) => (
              <option key={d.label} value={d.label}>
                {diseaseText(d, lang).name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">{tErr(error)}</p>}

      {!data && !error && (
        <div className="flex justify-center py-10 text-leaf-700">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Tile label={t("stats.total")} value={data.stats.total} />
            <Tile label={t("admin.members")} value={members} />
          </div>

          <StatsSummary stats={data.stats} title={t("history.summary")} />

          <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-leaf-100">
            <h2 className="mb-3 text-sm font-semibold text-zinc-600">{t("admin.breakdown")}</h2>
            {data.stats.byLabel.length ? (
              <BarList
                bars={data.stats.byLabel.map((b) => ({ key: b.label, label: nameOf(b.label), value: b.count }))}
                total={data.stats.total}
                unit={t("stats.times")}
              />
            ) : (
              <p className="py-4 text-center text-sm text-zinc-500">{t("admin.noData")}</p>
            )}
          </section>

          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-zinc-600">
              {t("admin.showing", { n: data.items.length, total: data.filteredTotal })}
            </span>
            <a
              href={query("csv")}
              download
              className="flex h-10 items-center gap-2 rounded-xl bg-citrus-500 px-4 text-sm font-bold text-white shadow active:bg-citrus-600"
            >
              <Download className="h-4 w-4" /> {t("admin.exportCsv")}
            </a>
          </div>

          {data.items.length === 0 ? (
            <p className="rounded-2xl bg-white p-6 text-center text-zinc-500 ring-1 ring-leaf-100">{t("admin.noScans")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {data.items.map((s) => {
                const cat = asCategory(s.disease.category);
                return (
                  <li key={s.id} className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-leaf-100">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-leaf-900">{diseaseText(s.disease, lang).name}</span>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${categoryBadge[cat]}`}>
                        {pct(s.confidence)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-zinc-500">
                      {s.user ? `${s.user.fullName} (@${s.user.username})` : t("admin.guestScans")}
                      {s.user?.farmName ? ` · ${s.user.farmName}` : ""} · {formatDate(lang, s.createdAt)}
                    </p>
                    {s.note && <p className="mt-1.5 rounded-lg bg-citrus-50 px-2 py-1 text-sm text-citrus-700">{s.note}</p>}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-leaf-100">
      <p className="text-xs font-medium text-zinc-600">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums text-leaf-900">{value}</p>
    </div>
  );
}
