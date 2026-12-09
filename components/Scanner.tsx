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
  RotateCcw,
  Save,
  ScanLine,
} from "lucide-react";
import { getClassifier, isUncertain, type ClassifyOutput } from "@/lib/edge-impulse";
import type { DiseaseDTO } from "@/lib/types";
import { asCategory, categoryBadge, categoryLabel, pct, severityBadge } from "@/lib/ui";
import TreatmentText from "@/components/TreatmentText";

type ModelState = "loading" | "ready" | "error";
type SaveState = "idle" | "saving" | "saved" | "error";

export default function Scanner() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [modelState, setModelState] = useState<ModelState>("loading");
  const [modelError, setModelError] = useState<string | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [output, setOutput] = useState<ClassifyOutput | null>(null);
  const [disease, setDisease] = useState<DiseaseDTO | null>(null);
  const [diseaseError, setDiseaseError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);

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
    streamRef.current?.getTracks().forEach((t) => t.stop());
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
    setOutput(null);
    setDisease(null);
    setDiseaseError(null);
    setScanError(null);
    setSnapshot(null);
    setNote("");
    setSaveState("idle");
    setSaveError(null);
  };

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        window.isSecureContext
          ? "เบราว์เซอร์นี้ไม่รองรับกล้องสด กรุณาใช้ปุ่ม “ถ่าย/เลือกรูป” แทน"
          : "กล้องสดใช้ได้เฉพาะเว็บที่เปิดผ่าน HTTPS กรุณาใช้ปุ่ม “ถ่าย/เลือกรูป” แทน",
      );
      return;
    }
    setCameraStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      setImageUrl(null);
      resetResult();
      setCameraOn(true);
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play().catch(() => {});
      }
    } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      setCameraError(
        name === "NotAllowedError"
          ? "ไม่ได้รับอนุญาตให้ใช้กล้อง กรุณาอนุญาตในการตั้งค่าเบราว์เซอร์ หรือใช้ปุ่ม “ถ่าย/เลือกรูป”"
          : name === "NotFoundError"
            ? "ไม่พบกล้องบนอุปกรณ์นี้"
            : "เปิดกล้องไม่สำเร็จ กรุณาลองใหม่ หรือใช้ปุ่ม “ถ่าย/เลือกรูป”",
      );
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
      const res = await fetch(`/api/diseases/${encodeURIComponent(label)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "โหลดข้อมูลโรคไม่สำเร็จ");
      diseaseCache.current.set(label, data);
      setDisease(data);
    } catch (e) {
      setDiseaseError(e instanceof Error ? e.message : "โหลดข้อมูลโรคไม่สำเร็จ");
    }
  };

  const runScan = async (source: HTMLVideoElement | HTMLImageElement) => {
    resetResult();
    setScanning(true);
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
      const out = await getClassifier().classify(source);
      setOutput(out);
      const top = out.results[0];
      if (top) void loadDisease(top.label);
    } catch (e) {
      setScanError(e instanceof Error ? e.message : "สแกนไม่สำเร็จ");
    } finally {
      setScanning(false);
    }
  };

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
    if (!output?.results[0]) return;
    setSaveState("saving");
    setSaveError(null);
    try {
      const top = output.results[0];
      const res = await fetch("/api/scans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          diseaseLabel: top.label,
          confidence: top.value,
          topResults: output.results.slice(0, 3),
          note: note.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? "บันทึกไม่สำเร็จ");
      setSaveState("saved");
    } catch (e) {
      setSaveState("error");
      setSaveError(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ");
    }
  };

  const top = output?.results[0];
  const uncertain = output ? isUncertain(top) : false;
  const category = disease ? asCategory(disease.category) : null;
  const hasPreview = cameraOn || !!imageUrl;

  return (
    <div className="flex flex-1 flex-col">
      {/* Header */}
      <header className="pt-safe bg-leaf-700 text-white">
        <div className="flex items-center justify-between px-5 pb-4 pt-4">
          <div>
            <h1 className="text-2xl font-bold">
              ส้ม<span className="text-citrus-400">ดี</span>
            </h1>
            <p className="text-sm text-leaf-100">ตรวจโรคใบและผลส้มด้วย AI</p>
          </div>
          <ModelBadge state={modelState} />
        </div>
      </header>

      {/* Preview */}
      <section className="px-4 pt-4">
        <div className="relative aspect-square w-full overflow-hidden rounded-3xl bg-leaf-900 shadow-lg">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`absolute inset-0 h-full w-full object-cover ${cameraOn ? "" : "hidden"}`}
          />
          {imageUrl && !cameraOn && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              ref={imgRef}
              src={imageUrl}
              alt="ภาพที่เลือก"
              onLoad={onImageLoaded}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}

          {!hasPreview && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-8 text-center text-leaf-100">
              <ScanLine className="h-16 w-16 text-citrus-400" strokeWidth={1.5} />
              <p className="text-lg font-semibold text-white">เปิดกล้องหรือเลือกรูปใบ/ผลส้ม</p>
              <p className="text-sm">วางใบหรือผลส้มให้อยู่กลางกรอบ ในที่ที่มีแสงสว่างเพียงพอ</p>
            </div>
          )}

          {/* Aim frame: the model sees the centre square of the image */}
          {hasPreview && (
            <div className="pointer-events-none absolute inset-[10%]">
              <Corner className="left-0 top-0 border-l-4 border-t-4 rounded-tl-2xl" />
              <Corner className="right-0 top-0 border-r-4 border-t-4 rounded-tr-2xl" />
              <Corner className="bottom-0 left-0 border-b-4 border-l-4 rounded-bl-2xl" />
              <Corner className="bottom-0 right-0 border-b-4 border-r-4 rounded-br-2xl" />
            </div>
          )}

          {scanning && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/50 text-white">
              <Loader2 className="h-10 w-10 animate-spin" />
              <span className="font-semibold">กำลังวิเคราะห์ภาพ…</span>
            </div>
          )}

          {cameraOn && (
            <button
              type="button"
              onClick={stopCamera}
              className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-black/60 px-3 py-2 text-sm font-medium text-white"
            >
              <CameraOff className="h-4 w-4" /> ปิดกล้อง
            </button>
          )}
        </div>

        {(cameraError || modelError) && (
          <p className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">
            {cameraError ?? `โหลดโมเดลไม่สำเร็จ: ${modelError}`}
          </p>
        )}
      </section>

      {/* Results */}
      <section className="flex flex-col gap-4 px-4 pt-4">
        {scanError && (
          <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">
            {scanError}
          </p>
        )}

        {output && top && (
          <div className="overflow-hidden rounded-3xl bg-white shadow-md ring-1 ring-leaf-100">
            {uncertain && (
              <div className="flex gap-3 border-b border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
                <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-500" />
                <p className="font-medium">
                  ภาพไม่ชัดเจนหรือไม่ใช่ใบ/ผลส้ม กรุณาขยับเข้าใกล้เป้าหมายแล้วลองใหม่
                </p>
              </div>
            )}

            <div className="flex gap-4 p-4">
              {snapshot && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={snapshot} alt="ภาพที่สแกน" className="h-20 w-20 shrink-0 rounded-2xl object-cover" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">ผลการวินิจฉัย</p>
                <h2 className="text-xl font-bold leading-snug text-leaf-900">
                  {disease?.nameTh ?? top.label}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {category && (
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${categoryBadge[category]}`}>
                      {categoryLabel[category]}
                    </span>
                  )}
                  {disease && disease.severity !== "-" && category !== "HEALTHY" && (
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${severityBadge(disease.severity)}`}>
                      {disease.severity}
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
                        i === 0 ? (uncertain ? "bg-amber-400" : "bg-leaf-500") : "bg-citrus-400/70"
                      }`}
                      style={{ width: `${Math.max(r.value * 100, 1)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>

            {diseaseError && (
              <p className="mx-4 mb-4 rounded-xl bg-zinc-50 px-3 py-2 text-sm text-zinc-600">
                ไม่สามารถโหลดวิธีรักษาจากฐานข้อมูลได้: {diseaseError}
              </p>
            )}

            {disease && !uncertain && (
              <div className="space-y-3 border-t border-leaf-100 bg-leaf-50/60 p-4">
                <div>
                  <h3 className="mb-1 font-bold text-leaf-800">ลักษณะอาการ</h3>
                  <p className="leading-relaxed text-zinc-800">{disease.symptoms}</p>
                </div>
                <div>
                  <h3 className="mb-1 font-bold text-citrus-700">
                    {category === "HEALTHY" ? "คำแนะนำการดูแล" : "วิธีป้องกันและรักษา"}
                  </h3>
                  <div className="text-zinc-800">
                    <TreatmentText text={disease.treatment} />
                  </div>
                </div>
                <Link href={`/diseases#${disease.label}`} className="inline-block text-sm font-semibold text-leaf-700 underline">
                  ดูในคลังความรู้
                </Link>
              </div>
            )}

            {/* Save */}
            <div className="space-y-3 border-t border-leaf-100 p-4">
              {saveState === "saved" ? (
                <div className="flex items-center justify-between gap-3">
                  <p className="flex items-center gap-2 font-semibold text-leaf-700">
                    <CheckCircle2 className="h-5 w-5" /> บันทึกผลเรียบร้อย
                  </p>
                  <Link href="/history" className="text-sm font-semibold text-leaf-700 underline">
                    ดูประวัติ
                  </Link>
                </div>
              ) : (
                <>
                  <label className="block">
                    <span className="mb-1 block text-sm font-medium text-zinc-700">บันทึกเพิ่มเติม (ไม่บังคับ)</span>
                    <input
                      type="text"
                      value={note}
                      maxLength={500}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="เช่น แปลง A แถวที่ 3"
                      className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-3 text-base outline-none focus:border-leaf-500 focus:ring-2 focus:ring-leaf-200"
                    />
                  </label>
                  {saveError && <p className="text-sm text-red-700">{saveError}</p>}
                  <button
                    type="button"
                    onClick={save}
                    disabled={saveState === "saving"}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-citrus-500 font-bold text-white shadow active:bg-citrus-600 disabled:opacity-60"
                  >
                    {saveState === "saving" ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />}
                    บันทึกผลการตรวจ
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
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={onPickFile}
          className="hidden"
        />
        {cameraOn ? (
          <div className="grid grid-cols-[1fr_auto] gap-3">
            <button
              type="button"
              onClick={() => videoRef.current && runScan(videoRef.current)}
              disabled={scanning || modelState !== "ready"}
              className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-leaf-600 text-lg font-bold text-white shadow-lg active:bg-leaf-700 disabled:opacity-60"
            >
              {scanning ? <Loader2 className="h-6 w-6 animate-spin" /> : <ScanLine className="h-6 w-6" />}
              สแกนภาพนี้
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="ถ่าย/เลือกรูป"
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
              เปิดกล้องสด
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={modelState === "error"}
              className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-citrus-500 text-base font-bold text-white shadow-lg active:bg-citrus-600 disabled:opacity-60"
            >
              <ImageUp className="h-5 w-5" />
              ถ่าย/เลือกรูป
            </button>
            {imageUrl && output && (
              <button
                type="button"
                onClick={() => imgRef.current && runScan(imgRef.current)}
                disabled={scanning}
                className="col-span-2 flex h-11 items-center justify-center gap-2 rounded-2xl bg-white text-sm font-semibold text-leaf-700 ring-1 ring-leaf-200"
              >
                <RotateCcw className="h-4 w-4" /> สแกนรูปนี้อีกครั้ง
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function Corner({ className }: { className: string }) {
  return <span className={`absolute h-10 w-10 border-citrus-400 ${className}`} />;
}

function ModelBadge({ state }: { state: ModelState }) {
  const map = {
    loading: { text: "กำลังโหลดโมเดล", cls: "bg-white/15 text-white", icon: <Loader2 className="h-3.5 w-3.5 animate-spin" /> },
    ready: { text: "พร้อมใช้งาน", cls: "bg-citrus-500 text-white", icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
    error: { text: "โหลดโมเดลไม่ได้", cls: "bg-red-600 text-white", icon: <AlertTriangle className="h-3.5 w-3.5" /> },
  }[state];
  return (
    <span className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${map.cls}`}>
      {map.icon}
      {map.text}
    </span>
  );
}
