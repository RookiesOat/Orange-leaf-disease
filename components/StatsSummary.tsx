"use client";

import type { ScanStats } from "@/lib/types";
import { useI18n } from "@/components/providers/LanguageProvider";

/** Total scans + healthy vs disease vs unclear split, as tiles and one stacked bar. */
export default function StatsSummary({ stats, title }: { stats: ScanStats; title: string }) {
  const { t } = useI18n();
  const share = (n: number) => (stats.total ? Math.round((n / stats.total) * 100) : 0);
  const parts = [
    { key: "healthy", n: stats.healthy, label: t("stats.healthy"), bar: "bg-leaf-500", text: "text-leaf-700" },
    { key: "disease", n: stats.disease, label: t("stats.disease"), bar: "bg-red-500", text: "text-red-700" },
    { key: "unknown", n: stats.unknown, label: t("stats.unknown"), bar: "bg-zinc-400", text: "text-zinc-600" },
  ];

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-leaf-100">
      <h2 className="text-sm font-semibold text-zinc-600">{title}</h2>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-4xl font-bold tabular-nums text-leaf-900">{stats.total}</span>
        <span className="text-sm text-zinc-500">{t("stats.total")}</span>
      </div>

      <div
        className="mt-3 flex h-3 gap-[2px] overflow-hidden rounded-full bg-zinc-100"
        role="img"
        aria-label={parts.map((p) => `${p.label} ${share(p.n)}%`).join(", ")}
      >
        {parts.map((p) =>
          p.n ? <div key={p.key} className={`${p.bar} h-full`} style={{ width: `${share(p.n)}%` }} /> : null,
        )}
      </div>

      <dl className="mt-3 grid grid-cols-3 gap-2">
        {parts.map((p) => (
          <div key={p.key} className="rounded-xl bg-zinc-50 px-2 py-2 text-center">
            <dt className="flex items-center justify-center gap-1.5 text-xs text-zinc-600">
              <span className={`h-2 w-2 rounded-full ${p.bar}`} />
              {p.label}
            </dt>
            <dd className={`mt-0.5 text-lg font-bold tabular-nums ${p.text}`}>
              {p.n} <span className="text-xs font-medium text-zinc-500">· {share(p.n)}%</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
