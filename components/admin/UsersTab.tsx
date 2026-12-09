"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, ShieldCheck, Trash2, UserPlus, UserRound, X } from "lucide-react";
import type { AdminUserDTO, Role } from "@/lib/types";
import { api } from "@/lib/fetcher";
import { formatDate } from "@/lib/i18n";
import { inputClass } from "@/lib/ui";
import { useI18n } from "@/components/providers/LanguageProvider";
import { useAuth } from "@/components/providers/AuthProvider";

type Editing = { mode: "create" } | { mode: "edit"; user: AdminUserDTO };

export default function UsersTab({ meId }: { meId: string }) {
  const { t, tErr, lang } = useI18n();
  const { refresh: refreshMe } = useAuth();
  const [users, setUsers] = useState<AdminUserDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const load = useCallback(
    () =>
      api<AdminUserDTO[]>("/api/admin/users")
        .then((u) => {
          setError(null);
          setUsers(u);
        })
        .catch((e: unknown) => {
          setError(e instanceof Error ? e.message : String(e));
          setUsers([]);
        }),
    [],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const remove = async (u: AdminUserDTO) => {
    if (u.id === meId) return;
    if (!window.confirm(t("admin.deleteConfirm", { name: `${u.fullName} (@${u.username})` }))) return;
    setDeleting(u.id);
    try {
      await api(`/api/admin/users/${u.id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setDeleting(null);
    }
  };

  const onSaved = async (saved: AdminUserDTO) => {
    setEditing(null);
    await load();
    if (saved.id === meId) void refreshMe(); // own name changed → header updates
  };

  return (
    <div className="flex flex-col gap-3 p-4">
      <button
        type="button"
        onClick={() => setEditing({ mode: "create" })}
        className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-leaf-600 font-bold text-white shadow active:bg-leaf-700"
      >
        <UserPlus className="h-5 w-5" /> {t("admin.addUser")}
      </button>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">{tErr(error)}</p>}

      {users === null ? (
        <div className="flex justify-center py-10 text-leaf-700">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {users.map((u) => {
            const isMe = u.id === meId;
            const Icon = u.role === "ADMIN" ? ShieldCheck : UserRound;
            return (
              <li key={u.id} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-leaf-100">
                <div className="flex items-start gap-3">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      u.role === "ADMIN" ? "bg-citrus-100 text-citrus-700" : "bg-leaf-100 text-leaf-700"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-leaf-900">{u.fullName}</span>
                      {isMe && (
                        <span className="rounded-full bg-leaf-700 px-2 py-0.5 text-[10px] font-bold text-white">
                          {t("admin.you")}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-zinc-600">
                      @{u.username} · {t(`role.${u.role}`)}
                    </p>
                    {u.farmName && <p className="text-sm text-citrus-700">{u.farmName}</p>}
                    <p className="mt-1 text-xs text-zinc-500">
                      {t("admin.scanCount", { n: u.scanCount })} · {t("admin.joined", { date: formatDate(lang, u.createdAt) })}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <IconButton label={t("admin.edit")} onClick={() => setEditing({ mode: "edit", user: u })}>
                      <Pencil className="h-4 w-4" />
                    </IconButton>
                    <IconButton
                      label={isMe ? t("admin.cannotDeleteSelf") : t("admin.delete")}
                      onClick={() => remove(u)}
                      disabled={isMe || deleting === u.id}
                      danger
                    >
                      {deleting === u.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    </IconButton>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editing && (
        <UserForm
          key={editing.mode === "edit" ? editing.user.id : "new"}
          editing={editing}
          meId={meId}
          onClose={() => setEditing(null)}
          onSaved={onSaved}
        />
      )}
    </div>
  );
}

function IconButton(props: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      disabled={props.disabled}
      aria-label={props.label}
      title={props.label}
      className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 disabled:opacity-35 ${
        props.danger ? "text-red-600 ring-red-100 active:bg-red-50" : "text-leaf-700 ring-leaf-100 active:bg-leaf-50"
      }`}
    >
      {props.children}
    </button>
  );
}

/** Bottom sheet for creating or editing a user (incl. role change and password reset). */
function UserForm({
  editing,
  meId,
  onClose,
  onSaved,
}: {
  editing: Editing;
  meId: string;
  onClose: () => void;
  onSaved: (u: AdminUserDTO) => void;
}) {
  const { t, tErr } = useI18n();
  const initial = editing.mode === "edit" ? editing.user : null;
  const isSelf = initial?.id === meId;
  const [form, setForm] = useState({
    username: initial?.username ?? "",
    fullName: initial?.fullName ?? "",
    farmName: initial?.farmName ?? "",
    role: (initial?.role ?? "USER") as Role,
    password: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = {
        username: form.username,
        fullName: form.fullName,
        farmName: form.farmName || null,
        role: form.role,
        ...(form.password ? { password: form.password } : {}),
      };
      const saved =
        editing.mode === "create"
          ? await api<AdminUserDTO>("/api/admin/users", { method: "POST", json: body })
          : await api<AdminUserDTO>(`/api/admin/users/${editing.user.id}`, { method: "PATCH", json: body });
      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={onClose}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="pb-safe max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-leaf-900">
            {t(editing.mode === "create" ? "admin.addUser" : "admin.editUser")}
          </h2>
          <button type="button" onClick={onClose} aria-label={t("admin.cancel")} className="rounded-full p-2 text-zinc-500">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col gap-3">
          <Field label={t("login.username")} hint={t("login.usernameHint")}>
            <input
              className={inputClass}
              value={form.username}
              onChange={set("username")}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
            />
          </Field>
          <Field label={t("login.fullName")}>
            <input className={inputClass} value={form.fullName} onChange={set("fullName")} required />
          </Field>
          <Field label={`${t("login.farmName")} (${t("login.optional")})`}>
            <input className={inputClass} value={form.farmName} onChange={set("farmName")} placeholder={t("login.farmPlaceholder")} />
          </Field>
          <Field label={t("admin.role")}>
            <select className={inputClass} value={form.role} onChange={set("role")} disabled={isSelf}>
              <option value="USER">{t("role.USER")} (USER)</option>
              <option value="ADMIN">{t("role.ADMIN")} (ADMIN)</option>
            </select>
          </Field>
          <Field
            label={editing.mode === "create" ? t("login.password") : t("admin.newPassword")}
            hint={editing.mode === "create" ? t("login.passwordHint") : t("admin.newPasswordHint")}
          >
            <input
              className={inputClass}
              type="password"
              value={form.password}
              onChange={set("password")}
              autoComplete="new-password"
              minLength={6}
              required={editing.mode === "create"}
            />
          </Field>

          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800 ring-1 ring-red-200">{tErr(error)}</p>}

          <div className="mt-1 grid grid-cols-2 gap-2">
            <button type="button" onClick={onClose} className="h-12 rounded-2xl font-semibold text-zinc-700 ring-1 ring-zinc-200">
              {t("admin.cancel")}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-leaf-600 font-bold text-white disabled:opacity-60"
            >
              {busy && <Loader2 className="h-5 w-5 animate-spin" />}
              {t("admin.save")}
            </button>
          </div>
        </div>
      </form>
    </div>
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
