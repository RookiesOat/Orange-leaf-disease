"use client";

import { useState } from "react";
import Link from "next/link";
import { BarChart3, Loader2, ShieldAlert, SlidersHorizontal, Users } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { useI18n } from "@/components/providers/LanguageProvider";
import { useAuth } from "@/components/providers/AuthProvider";
import AnalyticsTab from "@/components/admin/AnalyticsTab";
import UsersTab from "@/components/admin/UsersTab";
import SettingsTab from "@/components/admin/SettingsTab";

type Tab = "analytics" | "users" | "settings";

export default function AdminView() {
  const { t } = useI18n();
  const { user, loading } = useAuth();
  const [tab, setTab] = useState<Tab>("analytics");

  return (
    <>
      <PageHeader title={t("admin.title")} subtitle={t("admin.subtitle")} />
      {loading ? (
        <div className="flex justify-center py-16 text-leaf-700">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      ) : user?.role !== "ADMIN" ? (
        <div className="m-4 rounded-3xl bg-white p-6 text-center ring-1 ring-leaf-100">
          <ShieldAlert className="mx-auto h-10 w-10 text-red-500" />
          <p className="mt-2 font-semibold text-zinc-800">{t("admin.forbidden")}</p>
          <Link href={user ? "/" : "/login"} className="mt-4 inline-block rounded-xl bg-leaf-600 px-4 py-2 font-semibold text-white">
            {t(user ? "login.continue" : "header.login")}
          </Link>
        </div>
      ) : (
        <>
          <div role="tablist" className="sticky top-0 z-20 grid grid-cols-3 gap-2 border-b border-leaf-100 bg-leaf-50/95 p-3 backdrop-blur">
            {(
              [
                ["analytics", "admin.tabAnalytics", BarChart3],
                ["users", "admin.tabUsers", Users],
                ["settings", "admin.tabSettings", SlidersHorizontal],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`flex h-14 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-xs font-bold leading-tight sm:h-11 sm:flex-row sm:gap-1.5 sm:text-sm ring-1 transition-colors ${
                  tab === key ? "bg-leaf-700 text-white ring-leaf-700" : "bg-white text-zinc-700 ring-zinc-200"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" /> <span className="text-center">{t(label)}</span>
              </button>
            ))}
          </div>
          {tab === "analytics" ? <AnalyticsTab /> : tab === "users" ? <UsersTab meId={user.id} /> : <SettingsTab />}
        </>
      )}
    </>
  );
}
