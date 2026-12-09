"use client";

import Link from "next/link";
import { LogIn, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { useI18n } from "@/components/providers/LanguageProvider";
import { useAuth } from "@/components/providers/AuthProvider";
import { LANGS } from "@/lib/i18n";

/** Green header with page title, TH|EN toggle and compact account status (every page). */
export default function PageHeader({ title, subtitle }: { title: React.ReactNode; subtitle?: React.ReactNode }) {
  return (
    <header className="pt-safe bg-leaf-700 text-white">
      <div className="flex items-start justify-between gap-3 px-5 pb-5 pt-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold leading-tight">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-leaf-100">{subtitle}</p>}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <LanguageToggle />
          <AccountChip />
        </div>
      </div>
    </header>
  );
}

function LanguageToggle() {
  const { lang, setLang, t } = useI18n();
  return (
    <div role="group" aria-label={t("header.language")} className="flex rounded-full bg-leaf-900/40 p-0.5 text-xs font-bold">
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={`rounded-full px-2.5 py-1 transition-colors ${
            lang === l ? "bg-white text-leaf-800" : "text-leaf-100"
          }`}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

function AccountChip() {
  const { user, loading, logout } = useAuth();
  const { t } = useI18n();

  if (loading) return <span className="h-7 w-20 animate-pulse rounded-full bg-white/15" />;

  if (!user) {
    return (
      <Link
        href="/login"
        className="flex items-center gap-1 rounded-full bg-citrus-500 px-3 py-1 text-xs font-semibold text-white"
      >
        <LogIn className="h-3.5 w-3.5" /> {t("header.login")}
      </Link>
    );
  }

  const Icon = user.role === "ADMIN" ? ShieldCheck : UserRound;
  return (
    <div className="flex max-w-[11rem] items-center gap-1 rounded-full bg-white/15 py-0.5 pl-2.5 pr-0.5 text-xs">
      <Icon className="h-3.5 w-3.5 shrink-0 text-citrus-400" />
      <span className="truncate font-semibold" title={user.fullName}>
        {user.username}
      </span>
      <button
        type="button"
        onClick={() => void logout()}
        aria-label={t("header.logout")}
        title={t("header.logout")}
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/15 active:bg-white/30"
      >
        <LogOut className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
