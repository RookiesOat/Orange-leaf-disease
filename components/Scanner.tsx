"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  ImageUp,
  Loader2,
  LogIn,
  Hand,
  RotateCcw,
  Save,
  ScanLine,
  ScanSearch,
  ShieldCheck,
  SwitchCamera,
  UserX,
  Timer,
} from "lucide-react";
import { getClassifier, isUncertain, type ClassifyOutput } from "@/lib/edge-impulse";
import { screenImage, type GateReason } from "@/lib/image-gatekeeper";
import { DEFAULT_AI_SETTINGS, pct as pctLabel, sanitizeAiSettings, type AiSettings } from "@/lib/ai-settings";
import type { DiseaseDTO } from "@/lib/types";
import { api } from "@/lib/fetcher";
import { categoryText, diseaseText, type MessageKey } from "@/lib/i18n";
import { asCategory, categoryBadge, inputClass, pct, severityBadge } from "@/lib/ui";
import PageHeader from "@/components/PageHeader";
import TreatmentText from "@/components/TreatmentText";
import { useI18n } from "@/components/providers/LanguageProvider";
import { useAuth } from "@/components/providers/AuthProvider";

type ModelState = "loading" | "ready" | "error";
type SaveState = "idle" | "saving" | "saved" | "error";
type Facing = "environment" | "user";
type ScanMode = "manual" | "auto";
/** Why a frame was not diagnosed: gatekeeper reasons, or the model result was uncertain. */
type Rejection = GateReason | "uncertain";

/** Delay between auto scans, counted from when the previous classify() finished. */
const AUTO_SCAN_DELAY_MS = 1200;

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function Scanner() {
  const { t, tErr, lang } = useI18n();
  const { user, loading: authLoading } = useAuth();

  const videoRef = useRef<HTMLVideoElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [modelState, setModelState] = useState<ModelState>("loading");
  const [modelError, setModelError] = useState<string | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<MessageKey | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null); // error code or message
  const [output, setOutput] = useState<ClassifyOutput | null>(null);
  const [disease, setDisease] = useState<DiseaseDTO | null>(null);
  const [diseaseError, setDiseaseError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [facing, setFacing] = useState<Facing>("environment"); // requested facingMode (mobile)
  const [activeFacing, setActiveFacing] = useState<Facing | null>(null); // reported by the track
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null);
  const [scanMode, setScanMode] = useState<ScanMode>("manual");
  const [rejection, setRejection] = useState<Rejection | null>(null);
  const [skipColor, setSkipColor] = useState(false); // testing: bypass the colour gate
  // Global AI thresholds set by admins (GET /api/settings); defaults until loaded or on failure.
  const [aiSettings, setAiSettings] = useState<AiSettings>(DEFAULT_AI_SETTINGS);

  // Load on open, and again whenever the tab becomes visible. Coming back from /admin also
  // reloads: with cacheComponents the route is re-shown from <Activity>, which re-runs effects.
  useEffect(() => {
    let alive = true;
    const load = () =>
      api<unknown>("/api/settings")
        .then((raw) => alive && setAiSettings(sanitizeAiSettings(raw)))
        .catch(() => {}); // keep the current values (defaults 0.85 / 0.05 / true at first)
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    void load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const diseaseCache = useRef(new Map<string, DiseaseDTO>());

  // Preload the WASM model as soon as the page opens.
  useEffect(() => {
    let cancelled = false;
    getClassifier()
      .init()
      .then(() => !cancelled && setModelState("ready"))
      .catch((e: Error) => {
        if (cancelled) return;
        setModelState("error");
        setModelError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOn(false);
  }, []);

  // Release the camera when this route is hidden/unmounted (Activity cleans up effects).
  useEffect(() => stopCamera, [stopCamera]);

  // Revoke object URLs we created for uploads.
  useEffect(() => {
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [imageUrl]);

  const resetResult = () => {
    setRejection(null);
    setOutput(null);
    setDisease(null);
    setDiseaseError(null);
    setScanError(null);
    setSnapshot(null);
    setNote("");
    setSaveState("idle");
    setSaveError(null);
  };

  const cameraErrorKey = (e: unknown): MessageKey => {
    const name = e instanceof DOMException ? e.name : "";
    return name === "NotAllowedError"
      ? "scan.cameraDenied"
      : name === "NotFoundError" || name === "OverconstrainedError"
        ? "scan.cameraNotFound"
        : "scan.cameraFailed";
  };

  /**
   * Stop the current stream's tracks, then open a new one. Old tracks are always stopped
   * first: phones often refuse to open a second camera while one is still running.
   */
  const openStream = async (video: MediaTrackConstraints) => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video, audio: false });
    } catch (e) {
      // A webcam picked by deviceId may have been unplugged: retry as a preference.
      if (!(e instanceof DOMException && e.name === "OverconstrainedError" && video.deviceId)) throw e;
      const { deviceId, ...rest } = video;
      void deviceId;
      stream = await navigator.mediaDevices.getUserMedia({ video: rest, audio: false });
    }
    streamRef.current = stream;

    const settings = stream.getVideoTracks()[0]?.getSettings() ?? {};
    setActiveDeviceId(settings.deviceId ?? null);
    setActiveFacing(settings.facingMode === "user" || settings.facingMode === "environment" ? settings.facingMode : null);

    // Device labels/ids are only complete after permission is granted, so enumerate now.
    navigator.mediaDevices
      .enumerateDevices()
      .then((list) => setCameras(list.filter((d) => d.kind === "videoinput" && d.deviceId)))
      .catch(() => setCameras([]));

    const el = videoRef.current;
    if (el) {
      el.srcObject = stream;
      await el.play().catch(() => {});
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(window.isSecureContext ? "scan.cameraUnsupported" : "scan.cameraInsecure");
      return;
    }
    setCameraStarting(true);
    try {
      await openStream({ facingMode: { ideal: facing } });
      setImageUrl(null);
      resetResult();
      setCameraOn(true);
    } catch (e) {
      setCameraError(cameraErrorKey(e));
    } finally {
      setCameraStarting(false);
    }
  };

  // Phones/tablets: toggle front/back via facingMode. Desktops: cycle through webcams by deviceId.
  const isTouchDevice = () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

  const switchCamera = async () => {
    if (cameraStarting) return;
    setCameraError(null);
    setCameraStarting(true);
    try {
      if (isTouchDevice()) {
        const current = activeFacing ?? facing;
        const next: Facing = current === "environment" ? "user" : "environment";
        setFacing(next);
        await openStream({ facingMode: { ideal: next } });
      } else {
        const idx = cameras.findIndex((c) => c.deviceId === activeDeviceId);
        const next = cameras[(idx + 1) % cameras.length];
        await openStream(next ? { deviceId: { exact: next.deviceId } } : { facingMode: { ideal: facing } });
      }
    } catch (e) {
      setCameraOn(false);
      setCameraError(cameraErrorKey(e));
    } finally {
      setCameraStarting(false);
    }
  };

  const loadDisease = async (label: string) => {
    const cached = diseaseCache.current.get(label);
    if (cached) {
      setDisease(cached);
      return;
    }
    try {
      const data = await api<DiseaseDTO>(`/api/diseases/${encodeURIComponent(label)}`);
      diseaseCache.current.set(label, data);
      setDisease(data);
    } catch (e) {
      setDiseaseError(errText(e));
    }
  };

  /** Drop any diagnosis on screen (incl. one left from an earlier auto scan) and show why. */
  const reject = (reason: Rejection) => {
    setOutput(null);
    setDisease(null);
    setDiseaseError(null);
    setSaveState("idle");
    setSaveError(null);
    setRejection(reason);
  };

  const runScan = async (source: HTMLVideoElement | HTMLImageElement, opts: { auto?: boolean } = {}) => {
    if (opts.auto) {
      // Auto mode keeps the previous result (and the note being typed) until a new one arrives.
      setScanError(null);
    } else {
      resetResult();
      setScanning(true);
    }
    try {
      // Keep a still of what was scanned (camera) so the user sees what was classified.
      if (source instanceof HTMLVideoElement && source.videoWidth) {
        const side = Math.min(source.videoWidth, source.videoHeight);
        const c = document.createElement("canvas");
        c.width = c.height = 240;
        c.getContext("2d")?.drawImage(
          source,
          (source.videoWidth - side) / 2,
          (source.videoHeight - side) / 2,
          side,
          side,
          0,
          0,
          240,
          240,
        );
        setSnapshot(c.toDataURL("image/jpeg", 0.8));
      }
      // 1) Gatekeeper on the same centre square, before the WASM model runs.
      const gate = await screenImage(source, { skipColor: skipColor || !aiSettings.colorGatekeeperEnabled });
      if (!gate.valid) {
        reject(gate.reason);
        return;
      }
      // 2) Model, then the confidence rule (admin settings; default 85 % top-1, unknows < 5 %).
      const out = await getClassifier().classify(source);
      if (isUncertain(out.results, aiSettings)) {
        reject("uncertain");
        return;
      }
      setRejection(null);
      const top = out.results[0];
      if (opts.auto && top?.label !== output?.results[0]?.label) {
        // A different diagnosis: the previous "saved" state no longer applies.
        setSaveState("idle");
        setSaveError(null);
        setDiseaseError(null);
      }
      setOutput(out);
      if (top) void loadDisease(top.label);
    } catch (e) {
      const msg = errText(e);
      // Frames without data yet or overlapping calls are expected in auto mode; skip quietly.
      if (!(opts.auto && (msg === "model.notReady" || msg === "model.busy"))) setScanError(msg || "scan.failed");
    } finally {
      if (!opts.auto) setScanning(false);
    }
  };

  // Auto mode: sequential setTimeout loop (never requestAnimationFrame). The next scan is
  // scheduled only after the previous classify() has finished, so calls never overlap.
  const runScanRef = useRef(runScan);
  useEffect(() => {
    runScanRef.current = runScan;
  });

  useEffect(() => {
    if (scanMode !== "auto" || !cameraOn || modelState !== "ready" || saveState === "saving") return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      const video = videoRef.current;
      if (video && video.readyState >= 2) await runScanRef.current(video, { auto: true });
      if (!cancelled) timer = setTimeout(tick, AUTO_SCAN_DELAY_MS);
    };
    timer = setTimeout(tick, AUTO_SCAN_DELAY_MS);
    // Runs on camera off, switching back to manual, saving, and route hide/unmount (Activity).
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [scanMode, cameraOn, modelState, saveState]);

  const onPickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow picking the same file again
    if (!file) return;
    stopCamera();
    resetResult();
    setImageUrl(URL.createObjectURL(file));
  };

  const onImageLoaded = () => {
    if (imgRef.current) void runScan(imgRef.current);
  };

  const save = async () => {
    if (!output?.results[0] || rejection) return; // only accepted diagnoses can be saved
    setSaveState("saving");
    setSaveError(null);
    try {
      const top = output.results[0];
      await api("/api/scans", {
        method: "POST",
        json: {
          diseaseLabel: top.label,
          confidence: top.value,
          topResults: output.results.slice(0, 3),
          note: note.trim() || undefined,
        },
      });
      setSaveState("saved");
    } catch (e) {
      setSaveState("error");
      setSaveError(errText(e));
    }
  };

  const top = output?.results[0]; // only set for frames that passed the gate and the confidence rule
  const category = disease ? asCategory(disease.category) : null;
  const text = disease ? diseaseText(disease, lang) : null;
  const hasPreview = cameraOn || !!imageUrl;
  const autoActive = scanMode === "auto" && cameraOn;
  const canSwitchCamera = cameraOn && cameras.length > 1;
  const cameraName =
    activeFacing === "user"
      ? t("scan.cameraFront")
      : activeFacing === "environment"
        ? t("scan.cameraBack")
        : t("scan.cameraN", {
            n: Math.max(1, cameras.findIndex((c) => c.deviceId === activeDeviceId) + 1),
            total: cameras.length || 1,
          });

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title={lang === "th" ? <>ส้ม<span className="text-citrus-400">ดี</span></> : <>Som<span className="text-citrus-400">Dee</span></>}
        subtitle={t("app.tagline")}
      />

      {/* Preview */}
      <section className="px-4 pt-4">
        <div className="relative aspect-square w-full overflow-hidden rounded-3xl bg-leaf-900 shadow-lg">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`absolute inset-0 h-full w-full object-cover ${cameraOn ? "" : "hidden"} ${
              activeFacing === "user" ? "-scale-x-100" : ""
            }`}
          />
          {imageUrl && !cameraOn && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              ref={imgRef}
              src={imageUrl}
              alt={t("scan.selectedImage")}
              onLoad={onImageLoaded}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}

          {!hasPreview && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-8 text-center text-leaf-100">
              <ScanLine className="h-16 w-16 text-citrus-400" strokeWidth={1.5} />
              <p className="text-lg font-semibold text-white">{t("scan.emptyTitle")}</p>
              <p className="text-sm">{t("scan.emptyHint")}</p>
            </div>
          )}

          {/* Aim frame: the model sees the centre square of the image */}
          {hasPreview && (
            <div className="pointer-events-none absolute inset-[10%]">
              <Corner className="left-0 top-0 rounded-tl-2xl border-l-4 border-t-4" />
              <Corner className="right-0 top-0 rounded-tr-2xl border-r-4 border-t-4" />
              <Corner className="bottom-0 left-0 rounded-bl-2xl border-b-4 border-l-4" />
              <Corner className="bottom-0 right-0 rounded-br-2xl border-b-4 border-r-4" />
            </div>
          )}

          <div className="absolute left-3 top-3">
            <ModelBadge state={modelState} label={t(`model.${modelState}`)} />
          </div>

          {scanning && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/50 text-white">
              <Loader2 className="h-10 w-10 animate-spin" />
              <span className="font-semibold">{t("scan.analyzing")}</span>
            </div>
          )}

          {cameraOn && (
            <div className="absolute right-3 top-3 flex gap-2">
              {canSwitchCamera && (
                <button
                  type="button"
                  onClick={switchCamera}
                  disabled={cameraStarting}
                  aria-label={`${t("scan.switchCamera")} (${cameraName})`}
                  title={`${t("scan.switchCamera")} (${cameraName})`}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white disabled:opacity-60"
                >
                  {cameraStarting ? <Loader2 className="h-4 w-4 animate-spin" /> : <SwitchCamera className="h-4 w-4" />}
                </button>
              )}
              <button
                type="button"
                onClick={stopCamera}
                className="flex h-9 items-center gap-1 rounded-full bg-black/60 px-3 text-sm font-medium text-white"
              >
                <CameraOff className="h-4 w-4" /> {t("scan.closeCamera")}
              </button>
            </div>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-zinc-600">
          <span
            title={t("settings.badgeTitle", {
              conf: pctLabel(aiSettings.minConfidence),
              unknown: pctLabel(aiSettings.maxUnknownScore),
            })}
            className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 font-medium tabular-nums text-zinc-600 ring-1 ring-zinc-200"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-leaf-600" />
            {t("settings.badge", { conf: pctLabel(aiSettings.minConfidence) })}
            {!aiSettings.colorGatekeeperEnabled && <span className="text-amber-700">· {t("settings.badgeColorOff")}</span>}
          </span>
          {aiSettings.colorGatekeeperEnabled && (
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={skipColor}
                onChange={(e) => setSkipColor(e.target.checked)}
                className="h-4 w-4 accent-leaf-600"
              />
              {t("gate.skipColor")}
            </label>
          )}
        </div>

        {(cameraError || modelError) && (
          <p className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">
            {cameraError ? t(cameraError) : t("model.loadFailed", { msg: modelError ?? "" })}
          </p>
        )}
      </section>

      {/* Results */}
      <section className="flex flex-col gap-4 px-4 pt-4">
        {scanError && (
          <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">{tErr(scanError)}</p>
        )}

        {rejection && !output && (
          <RejectionCard
            reason={rejection}
            snapshot={snapshot}
            auto={autoActive}
            title={t("gate.title")}
            message={t(rejection === "person_detected" ? "gate.person" : "gate.noCitrus")}
            autoHint={t("gate.autoHint")}
            snapshotAlt={t("scan.scannedImage")}
          />
        )}

        {output && top && (
          <div className="overflow-hidden rounded-3xl bg-white shadow-md ring-1 ring-leaf-100">

            <div className="flex gap-4 p-4">
              {snapshot && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={snapshot} alt={t("scan.scannedImage")} className="h-20 w-20 shrink-0 rounded-2xl object-cover" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">{t("scan.result")}</p>
                <h2 className="text-xl font-bold leading-snug text-leaf-900">{text?.name ?? top.label}</h2>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {category && (
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${categoryBadge[category]}`}>
                      {categoryText(lang, category)}
                    </span>
                  )}
                  {disease && text && disease.severity !== "-" && category !== "HEALTHY" && (
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${severityBadge(disease.severity)}`}>
                      {text.severity}
                    </span>
                  )}
                  <span className="text-xs text-zinc-500">{output.timingMs} ms</span>
                </div>
              </div>
            </div>

            <ul className="space-y-2 px-4 pb-4">
              {output.results.slice(0, 3).map((r, i) => (
                <li key={r.label}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className={i === 0 ? "font-semibold" : "text-zinc-600"}>{r.label}</span>
                    <span className="font-mono tabular-nums">{pct(r.value)}</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-zinc-100">
                    <div
                      className={`h-full rounded-full ${
                        i === 0 ? "bg-leaf-500" : "bg-citrus-400/70"
                      }`}
                      style={{ width: `${Math.max(r.value * 100, 1)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>

            {diseaseError && (
              <p className="mx-4 mb-4 rounded-xl bg-zinc-50 px-3 py-2 text-sm text-zinc-600">
                {t("scan.diseaseLoadFailed", { msg: tErr(diseaseError) })}
              </p>
            )}

            {disease && text && (
              <div className="space-y-3 border-t border-leaf-100 bg-leaf-50/60 p-4">
                <div>
                  <h3 className="mb-1 font-bold text-leaf-800">{t("disease.symptoms")}</h3>
                  <p className="leading-relaxed text-zinc-800">{text.symptoms}</p>
                </div>
                <div>
                  <h3 className="mb-1 font-bold text-citrus-700">
                    {t(category === "HEALTHY" ? "disease.care" : "disease.treatment")}
                  </h3>
                  <div className="text-zinc-800">
                    <TreatmentText text={text.treatment} />
                  </div>
                </div>
                <Link href={`/diseases#${disease.label}`} className="inline-block text-sm font-semibold text-leaf-700 underline">
                  {t("scan.viewInLibrary")}
                </Link>
              </div>
            )}

            {/* Save — members only */}
            <div className="space-y-3 border-t border-leaf-100 p-4">
              {authLoading ? (
                <div className="h-12 animate-pulse rounded-2xl bg-zinc-100" />
              ) : !user ? (
                <div className="rounded-2xl bg-citrus-50 p-4 ring-1 ring-citrus-100">
                  <p className="text-sm leading-relaxed text-zinc-800">{t("scan.guestSave")}</p>
                  <Link
                    href="/login"
                    className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-citrus-500 font-bold text-white shadow active:bg-citrus-600"
                  >
                    <LogIn className="h-5 w-5" /> {t("scan.guestSaveBtn")}
                  </Link>
                </div>
              ) : saveState === "saved" ? (
                <div className="flex items-center justify-between gap-3">
                  <p className="flex items-center gap-2 font-semibold text-leaf-700">
                    <CheckCircle2 className="h-5 w-5 shrink-0" /> {t("scan.saved")}
                  </p>
                  <Link href="/history" className="shrink-0 text-sm font-semibold text-leaf-700 underline">
                    {t("scan.viewHistory")}
                  </Link>
                </div>
              ) : (
                <>
                  <label className="block">
                    <span className="mb-1 block text-sm font-medium text-zinc-700">{t("scan.noteLabel")}</span>
                    <input
                      type="text"
                      value={note}
                      maxLength={500}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder={t("scan.notePlaceholder")}
                      className={inputClass}
                    />
                  </label>
                  {saveError && <p className="text-sm text-red-700">{tErr(saveError)}</p>}
                  <button
                    type="button"
                    onClick={save}
                    disabled={saveState === "saving"}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-citrus-500 font-bold text-white shadow active:bg-citrus-600 disabled:opacity-60"
                  >
                    {saveState === "saving" ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />}
                    {t("scan.save")}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </section>

      <div className="flex-1" />

      {/* Thumb-zone controls */}
      <section className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 mt-4 bg-gradient-to-t from-leaf-50 via-leaf-50 to-leaf-50/0 px-4 pb-3 pt-6">
        <input ref={fileInputRef} type="file" accept="image/*" onChange={onPickFile} className="hidden" />

        {/* Scan mode: manual (default) or auto */}
        <div role="radiogroup" aria-label={t("scan.modeLabel")} className="mb-2 grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 shadow-sm ring-1 ring-leaf-200">
          {(
            [
              ["manual", "scan.modeManual", Hand],
              ["auto", "scan.modeAuto", Timer],
            ] as const
          ).map(([mode, label, Icon]) => (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={scanMode === mode}
              onClick={() => setScanMode(mode)}
              className={`flex h-9 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition-colors ${
                scanMode === mode ? "bg-leaf-700 text-white" : "text-zinc-600"
              }`}
            >
              <Icon className="h-4 w-4" /> {t(label)}
            </button>
          ))}
        </div>
        {scanMode === "auto" && !cameraOn && <p className="mb-2 text-center text-xs text-zinc-600">{t("scan.autoHint")}</p>}

        {cameraOn ? (
          <div className="grid grid-cols-[1fr_auto] gap-3">
            {autoActive ? (
              <div className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-leaf-100 text-base font-bold text-leaf-800 ring-1 ring-leaf-200">
                <Timer className="h-5 w-5 animate-pulse" />
                {saveState === "saving" ? t("scan.autoPausedSaving") : t("scan.autoScanning")}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => videoRef.current && runScan(videoRef.current)}
                disabled={scanning || modelState !== "ready"}
                className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-leaf-600 text-lg font-bold text-white shadow-lg active:bg-leaf-700 disabled:opacity-60"
              >
                {scanning ? <Loader2 className="h-6 w-6 animate-spin" /> : <ScanLine className="h-6 w-6" />}
                {t("scan.scanThis")}
              </button>
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label={t("scan.pickImage")}
              className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-leaf-700 shadow ring-1 ring-leaf-200"
            >
              <ImageUp className="h-6 w-6" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={startCamera}
              disabled={cameraStarting}
              className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-leaf-600 text-base font-bold text-white shadow-lg active:bg-leaf-700 disabled:opacity-60"
            >
              {cameraStarting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />}
              {t("scan.openCamera")}
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={modelState === "error"}
              className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-citrus-500 text-base font-bold text-white shadow-lg active:bg-citrus-600 disabled:opacity-60"
            >
              <ImageUp className="h-5 w-5" />
              {t("scan.pickImage")}
            </button>
            {imageUrl && output && (
              <button
                type="button"
                onClick={() => imgRef.current && runScan(imgRef.current)}
                disabled={scanning}
                className="col-span-2 flex h-11 items-center justify-center gap-2 rounded-2xl bg-white text-sm font-semibold text-leaf-700 ring-1 ring-leaf-200"
              >
                <RotateCcw className="h-4 w-4" /> {t("scan.rescan")}
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function RejectionCard(props: {
  reason: Rejection;
  snapshot: string | null;
  auto: boolean;
  title: string;
  message: string;
  autoHint: string;
  snapshotAlt: string;
}) {
  const Icon = props.reason === "person_detected" ? UserX : ScanSearch;
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex gap-3 rounded-3xl p-4 ring-1 ${
        props.auto ? "bg-white/80 text-zinc-800 ring-amber-200" : "bg-amber-50 text-amber-950 ring-amber-200 shadow-sm"
      }`}
    >
      {props.snapshot ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={props.snapshot} alt={props.snapshotAlt} className="h-16 w-16 shrink-0 rounded-2xl object-cover opacity-80" />
      ) : (
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
          <Icon className="h-6 w-6" />
        </span>
      )}
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 font-bold">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" /> {props.title}
        </p>
        <p className="mt-1 text-sm leading-relaxed">{props.message}</p>
        {props.auto && <p className="mt-1 text-xs text-zinc-500">{props.autoHint}</p>}
      </div>
    </div>
  );
}

function Corner({ className }: { className: string }) {
  return <span className={`absolute h-10 w-10 border-citrus-400 ${className}`} />;
}

function ModelBadge({ state, label }: { state: ModelState; label: string }) {
  const map = {
    loading: { cls: "bg-black/55 text-white", icon: <Loader2 className="h-3.5 w-3.5 animate-spin" /> },
    ready: { cls: "bg-citrus-500 text-white", icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
    error: { cls: "bg-red-600 text-white", icon: <AlertTriangle className="h-3.5 w-3.5" /> },
  }[state];
  return (
    <span className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold shadow ${map.cls}`}>
      {map.icon}
      {label}
    </span>
  );
}
