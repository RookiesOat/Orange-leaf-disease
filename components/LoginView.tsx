"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, LogIn, ShieldCheck, Sprout, UserPlus, Zap } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { useI18n } from "@/components/providers/LanguageProvider";
import { useAuth } from "@/components/providers/AuthProvider";
import { inputClass } from "@/lib/ui";
import type { SessionUser } from "@/lib/types";

type Tab = "login" | "register";

export default function LoginView() {
  const { t, tErr } = useI18n();
  const { user, loading, login, register, loginDemo, demoLogin } = useAuth();
  const router = useRouter();

  const [tab, setTab] = useState<Tab>("login");
  const [form, setForm] = useState({ username: "", password: "", fullName: "", farmName: "" });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const done = (u: SessionUser) => router.push(u.role === "ADMIN" ? "/admin" : "/");

  const run = async (key: string, fn: () => Promise<SessionUser>) => {
    setBusy(key);
    setError(null);
    try {
      done(await fn());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(tab, () =>
      tab === "login"
        ? login(form.username, form.password)
        : register({
            username: form.username,
            password: form.password,
            fullName: form.fullName,
            farmName: form.farmName || undefined,
          }),
    );
  };

  return (
    <>
      <PageHeader title={t("login.title")} subtitle={t("login.subtitle")} />
      <div className="flex flex-col gap-4 p-4">
        {!loading && user && (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-leaf-100 px-4 py-3 text-leaf-900">
            <span className="text-sm font-medium">{t("login.loggedInAs", { name: user.fullName })}</span>
            <Link href="/" className="shrink-0 text-sm font-semibold underline">
              {t("login.continue")}
            </Link>
          </div>
        )}

        {/* Quick demo login for judges */}
        {demoLogin && (
          <section className="rounded-3xl bg-gradient-to-br from-citrus-500 to-citrus-600 p-4 text-white shadow-md">
            <h2 className="flex items-center gap-2 font-bold">
              <Zap className="h-5 w-5" /> {t("login.demoTitle")}
            </h2>
            <p className="mt-1 text-sm text-citrus-50">{t("login.demoText")}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <DemoButton
                icon={<Sprout className="h-5 w-5" />}
                title="farmer1"
                subtitle={t("login.demoFarmer")}
                busy={busy === "farmer1"}
                disabled={!!busy}
                onClick={() => run("farmer1", () => loginDemo("farmer1"))}
              />
              <DemoButton
                icon={<ShieldCheck className="h-5 w-5" />}
                title="admin"
                subtitle={t("login.demoAdmin")}
                busy={busy === "admin"}
                disabled={!!busy}
                onClick={() => run("admin", () => loginDemo("admin"))}
              />
            </div>
          </section>
        )}

        <section className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-leaf-100">
          <div role="tablist" className="grid grid-cols-2 border-b border-leaf-100">
            {(["login", "register"] as const).map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                onClick={() => {
                  setTab(k);
                  setError(null);
                }}
                className={`py-3.5 text-sm font-bold transition-colors ${
                  tab === k ? "border-b-2 border-leaf-600 text-leaf-800" : "text-zinc-500"
                }`}
              >
                {t(k === "login" ? "login.tabLogin" : "login.tabRegister")}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="flex flex-col gap-3 p-4">
            <Field label={t("login.username")} hint={tab === "register" ? t("login.usernameHint") : undefined}>
              <input
                className={inputClass}
                value={form.username}
                onChange={set("username")}
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
              />
            </Field>
            <Field label={t("login.password")} hint={tab === "register" ? t("login.passwordHint") : undefined}>
              <input
                className={inputClass}
                type="password"
                value={form.password}
                onChange={set("password")}
                autoComplete={tab === "login" ? "current-password" : "new-password"}
                minLength={tab === "register" ? 6 : undefined}
                required
              />
            </Field>
            {tab === "register" && (
              <>
                <Field label={t("login.fullName")}>
                  <input className={inputClass} value={form.fullName} onChange={set("fullName")} autoComplete="name" required />
                </Field>
                <Field label={`${t("login.farmName")} (${t("login.optional")})`}>
                  <input
                    className={inputClass}
                    value={form.farmName}
                    onChange={set("farmName")}
                    placeholder={t("login.farmPlaceholder")}
                    autoComplete="organization"
                  />
                </Field>
              </>
            )}

            {error && (
              <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800 ring-1 ring-red-200">
                {tErr(error)}
              </p>
            )}

            <button
              type="submit"
              disabled={!!busy}
              className="mt-1 flex h-12 items-center justify-center gap-2 rounded-2xl bg-leaf-600 font-bold text-white shadow active:bg-leaf-700 disabled:opacity-60"
            >
              {busy === tab ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : tab === "login" ? (
                <LogIn className="h-5 w-5" />
              ) : (
                <UserPlus className="h-5 w-5" />
              )}
              {t(tab === "login" ? "login.submitLogin" : "login.submitRegister")}
            </button>
          </form>
        </section>
      </div>
    </>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-zinc-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-zinc-500">{hint}</span>}
    </label>
  );
}

function DemoButton(props: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  busy: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      disabled={props.disabled}
      className="flex items-center gap-2 rounded-2xl bg-white px-3 py-3 text-left text-leaf-900 shadow active:bg-citrus-50 disabled:opacity-70"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-leaf-100 text-leaf-700">
        {props.busy ? <Loader2 className="h-5 w-5 animate-spin" /> : props.icon}
      </span>
      <span className="min-w-0">
        <span className="block font-mono text-sm font-bold">{props.title}</span>
        <span className="block truncate text-xs text-zinc-600">{props.subtitle}</span>
      </span>
    </button>
  );
}
