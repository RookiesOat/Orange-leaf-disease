"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Gauge, Loader2, RotateCcw, Save, ShieldCheck, Sparkles, SunDim } from "lucide-react";
import {
  AI_PRESETS,
  DEFAULT_AI_SETTINGS,
  SETTINGS_RANGE,
  pct,
  presetOf,
  roundPct,
  type AdminAiSettingsDTO,
  type AiSettings,
  type PresetKey,
} from "@/lib/ai-settings";
import { api } from "@/lib/fetcher";
import { formatDate } from "@/lib/i18n";
import { useI18n } from "@/components/providers/LanguageProvider";

const PRESET_ICONS = { flexible: SunDim, standard: Gauge, strict: ShieldCheck } as const;

const same = (a: AiSettings, b: AiSettings) =>
  roundPct(a.minConfidence) === roundPct(b.minConfidence) &&
  roundPct(a.maxUnknownScore) === roundPct(b.maxUnknownScore) &&
  a.colorGatekeeperEnabled === b.colorGatekeeperEnabled;

const pick = (s: AiSettings): AiSettings => ({
  minConfidence: s.minConfidence,
  maxUnknownScore: s.maxUnknownScore,
  colorGatekeeperEnabled: s.colorGatekeeperEnabled,
});

export default function SettingsTab() {
  const { t, tErr, lang } = useI18n();
  const [saved, setSaved] = useState<AdminAiSettingsDTO | null>(null);
  const [form, setForm] = useState<AiSettings>(DEFAULT_AI_SETTINGS);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    let alive = true;
    api<AdminAiSettingsDTO>("/api/admin/settings")
      .then((s) => {
        if (!alive) return;
        setSaved(s);
        setForm(pick(s));
      })
      .catch((e: unknown) => alive && setLoadError(e instanceof Error ? e.message : String(e)));
    return () => {
      alive = false;
    };
  }, []);

  const update = (patch: Partial<AiSettings>) => {
    setJustSaved(false);
    setError(null);
    setForm((f) => ({ ...f, ...patch }));
  };

  const dirty = saved ? !same(form, saved) : false;
  const activePreset = presetOf(form);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const s = await api<AdminAiSettingsDTO>("/api/admin/settings", { method: "PATCH", json: form });
      setSaved(s);
      setForm(pick(s));
      setJustSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  if (!saved && !loadError) {
    return (
      <div className="flex justify-center py-16 text-leaf-700">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }
  if (!saved) {
    return <p className="m-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">{tErr(loadError)}</p>;
  }

  return (
    <div className="flex flex-col gap-4 p-4 pb-8">
      <p className="rounded-2xl bg-leaf-100/60 px-4 py-3 text-sm text-leaf-900">{t("settings.intro")}</p>

      {/* Presets */}
      <section className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-leaf-100">
        <h2 className="flex items-center gap-2 font-bold text-zinc-900">
          <Sparkles className="h-4 w-4 text-citrus-500" /> {t("settings.presets")}
        </h2>
        <div role="radiogroup" aria-label={t("settings.presets")} className="mt-3 grid grid-cols-3 gap-2">
          {(Object.keys(AI_PRESETS) as PresetKey[]).map((key) => {
            const p = AI_PRESETS[key];
            const Icon = PRESET_ICONS[key];
            const on = activePreset === key;
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => update(p)}
                className={`flex flex-col items-center gap-1 rounded-2xl px-2 py-3 text-center ring-1 transition-colors ${
                  on ? "bg-leaf-700 text-white ring-leaf-700" : "bg-white text-zinc-800 ring-zinc-200 active:bg-leaf-50"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-sm font-bold">{t(`settings.preset.${key}`)}</span>
                <span className={`text-[11px] tabular-nums ${on ? "text-leaf-100" : "text-zinc-500"}`}>
                  ≥ {pct(p.minConfidence)} · {t("settings.unknownShort")} &lt; {pct(p.maxUnknownScore)}
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs leading-relaxed text-zinc-500">
          {activePreset ? t(`settings.preset.${activePreset}Hint`) : t("settings.preset.custom")}
        </p>
      </section>

      {/* Fine tuning */}
      <section className="flex flex-col gap-5 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-leaf-100">
        <Slider
          id="minConfidence"
          label={t("settings.minConfidence")}
          hint={t("settings.minConfidenceHint")}
          value={form.minConfidence}
          {...SETTINGS_RANGE.minConfidence}
          onChange={(v) => update({ minConfidence: v })}
        />
        <Slider
          id="maxUnknownScore"
          label={t("settings.maxUnknown")}
          hint={t("settings.maxUnknownHint")}
          value={form.maxUnknownScore}
          {...SETTINGS_RANGE.maxUnknownScore}
          onChange={(v) => update({ maxUnknownScore: v })}
        />

        <div className="flex items-start justify-between gap-4">
          <div>
            <p id="colorGate-label" className="font-semibold text-zinc-900">
              {t("settings.colorGate")}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">{t("settings.colorGateHint")}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={form.colorGatekeeperEnabled}
            aria-labelledby="colorGate-label"
            onClick={() => update({ colorGatekeeperEnabled: !form.colorGatekeeperEnabled })}
            className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${
              form.colorGatekeeperEnabled ? "bg-leaf-600" : "bg-zinc-300"
            }`}
          >
            <span
              className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-[left] ${
                form.colorGatekeeperEnabled ? "left-7" : "left-1"
              }`}
            />
          </button>
        </div>
      </section>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">{tErr(error)}</p>}

      <div className="grid grid-cols-[auto_1fr] gap-2">
        <button
          type="button"
          onClick={() => update(DEFAULT_AI_SETTINGS)}
          disabled={saving || same(form, DEFAULT_AI_SETTINGS)}
          className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-white px-4 font-semibold text-zinc-700 ring-1 ring-zinc-200 disabled:opacity-50"
        >
          <RotateCcw className="h-4 w-4" /> {t("settings.reset")}
        </button>
        <button
          type="button"
          onClick={save}
          disabled={saving || !dirty}
          className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-leaf-600 font-bold text-white shadow active:bg-leaf-700 disabled:bg-zinc-300 disabled:shadow-none"
        >
          {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />} {t("settings.save")}
        </button>
      </div>

      <p role="status" aria-live="polite" className="text-center text-xs text-zinc-500">
        {justSaved ? (
          <span className="inline-flex items-center gap-1 font-semibold text-leaf-700">
            <CheckCircle2 className="h-4 w-4" /> {t("settings.saved")}
          </span>
        ) : dirty ? (
          t("settings.unsaved")
        ) : saved.updatedAt ? (
          t("settings.lastUpdated", {
            date: formatDate(lang, saved.updatedAt),
            name: saved.updatedBy ? saved.updatedBy.fullName : t("settings.unknownAdmin"),
          })
        ) : (
          t("settings.neverUpdated")
        )}
      </p>
    </div>
  );
}

function Slider(props: {
  id: string;
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={props.id} className="font-semibold text-zinc-900">
          {props.label}
        </label>
        <span className="text-lg font-bold tabular-nums text-leaf-700">{pct(props.value)}</span>
      </div>
      <input
        id={props.id}
        type="range"
        min={props.min}
        max={props.max}
        step={0.01}
        value={props.value}
        onChange={(e) => props.onChange(roundPct(Number(e.target.value)))}
        className="mt-2 h-8 w-full accent-leaf-600"
      />
      <div className="flex justify-between text-[11px] tabular-nums text-zinc-400">
        <span>{pct(props.min)}</span>
        <span>{pct(props.max)}</span>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-zinc-500">{props.hint}</p>
    </div>
  );
}
