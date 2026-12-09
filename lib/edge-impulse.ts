/**
 * Edge Impulse WebAssembly classifier (client-side only).
 *
 * Loads /model/edge-impulse-standalone.js once per page session (singleton),
 * pre-processes a <video>/<img> frame (center-crop → resize → 0xRRGGBB floats)
 * and runs the classifier, freeing all WASM memory after every call so iOS
 * Safari does not run out of memory.
 */

import { DEFAULT_AI_SETTINGS, type AiSettings } from "@/lib/ai-settings";

export type ClassificationResult = { label: string; value: number };

export type ClassifyOutput = {
  results: ClassificationResult[]; // sorted by value, highest first
  anomaly?: number;
  timingMs: number;
};

export type ModelProperties = {
  image_input_width: number;
  image_input_height: number;
  image_channel_count?: number;
  label_count?: number;
  [key: string]: unknown;
};

/* ---- Minimal typings for the Emscripten/embind module ---- */
type EmbindHandle = { delete(): void };
type EmbindVector<T> = EmbindHandle & { size(): number; get(i: number): T };
type EIClassification = EmbindHandle & { label: string; value: number };
type EIResult = EmbindHandle & {
  result: number;
  anomaly?: number;
  // newer SDKs expose `classification` as a vector; older ones make ret itself the vector
  classification?: EmbindVector<EIClassification>;
  size?: () => number;
  get?: (i: number) => EIClassification;
};

type EIModule = {
  locateFile?: (path: string) => string;
  onRuntimeInitialized?: () => void;
  onAbort?: (what: unknown) => void;
  init?: () => void;
  get_properties?: () => ModelProperties;
  run_classifier: (ptr: number, length: number, debug: boolean) => EIResult;
  _malloc: (bytes: number) => number;
  _free: (ptr: number) => void;
  HEAPU8: Uint8Array;
};

declare global {
  interface Window {
    Module?: Partial<EIModule>;
  }
}

const SCRIPT_SRC = "/model/edge-impulse-standalone.js";
const SCRIPT_ID = "edge-impulse-standalone";

export type ImageSource = HTMLVideoElement | HTMLImageElement;

class EdgeImpulseClassifier {
  private module: EIModule | null = null;
  private loading: Promise<void> | null = null;
  private props: ModelProperties | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private busy = false;

  get ready() {
    return this.module !== null;
  }

  get properties() {
    return this.props;
  }

  /** Load the WASM runtime once. Safe to call many times / from many components. */
  init(): Promise<void> {
    if (this.module) return Promise.resolve();
    if (this.loading) return this.loading;
    if (typeof window === "undefined") {
      return Promise.reject(new Error("Edge Impulse can only run in the browser"));
    }

    this.loading = new Promise<void>((resolve, reject) => {
      const fail = (err: unknown) => {
        this.loading = null; // allow retry
        document.getElementById(SCRIPT_ID)?.remove();
        reject(err instanceof Error ? err : new Error(String(err)));
      };

      // window.Module must exist BEFORE the script runs; the script picks it up
      // via `var Module = typeof Module != 'undefined' ? Module : {}`.
      const mod: Partial<EIModule> = {
        // Absolute path, so the .wasm is found from any route (/history, /diseases…)
        locateFile: (path: string) => `/model/${path}`,
        onRuntimeInitialized: () => {
          try {
            const m = window.Module as EIModule;
            if (typeof m.init === "function") m.init();
            const props = typeof m.get_properties === "function" ? m.get_properties() : null;
            if (!props?.image_input_width || !props?.image_input_height) {
              throw new Error("Model properties are missing image_input_width/height");
            }
            this.props = {
              ...props,
              image_input_width: Number(props.image_input_width),
              image_input_height: Number(props.image_input_height),
            };
            this.module = m;
            resolve();
          } catch (e) {
            fail(e);
          }
        },
        onAbort: (what) => fail(new Error(`WASM aborted: ${String(what)}`)),
      };
      window.Module = mod;

      const script = document.createElement("script");
      script.id = SCRIPT_ID;
      script.src = SCRIPT_SRC;
      script.async = true;
      script.onerror = () => fail(new Error("Failed to load /model/edge-impulse-standalone.js"));
      document.body.appendChild(script);
    });

    return this.loading;
  }

  /**
   * Center-crop the source to a square, resize to the model input size and
   * convert RGBA pixels to Float32Array of packed 0xRRGGBB values.
   */
  private preprocess(source: ImageSource): Float32Array {
    if (!this.props) throw new Error("Model not initialised");
    const { image_input_width: w, image_input_height: h } = this.props;

    const srcW = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
    const srcH = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
    if (!srcW || !srcH) throw new Error("model.notReady");

    const side = Math.min(srcW, srcH);
    const sx = (srcW - side) / 2;
    const sy = (srcH - side) / 2;

    if (!this.canvas) this.canvas = document.createElement("canvas");
    const canvas = this.canvas;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Canvas 2D is not supported");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, sx, sy, side, side, 0, 0, w, h);

    const { data } = ctx.getImageData(0, 0, w, h);
    const features = new Float32Array(w * h);
    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      features[p] = data[i] * 65536 + data[i + 1] * 256 + data[i + 2];
    }
    return features;
  }

  /** Classify a single frame. Not intended for a realtime loop. */
  async classify(source: ImageSource): Promise<ClassifyOutput> {
    await this.init();
    const m = this.module!;
    if (this.busy) throw new Error("model.busy");
    this.busy = true;

    const started = performance.now();
    let ptr = 0;
    let ret: EIResult | null = null;
    try {
      const features = this.preprocess(source);
      const bytes = features.length * features.BYTES_PER_ELEMENT;
      ptr = m._malloc(bytes);
      if (!ptr) throw new Error("WASM malloc failed");
      // Read HEAPU8 *after* malloc: memory growth replaces the buffer.
      m.HEAPU8.set(new Uint8Array(features.buffer, features.byteOffset, bytes), ptr);

      ret = m.run_classifier(ptr, features.length, false);
      if (ret.result !== 0) throw new Error(`run_classifier failed (${ret.result})`);

      const results: ClassificationResult[] = [];
      const vec = ret.classification;
      const count = vec ? vec.size() : (ret.size?.() ?? 0);
      for (let i = 0; i < count; i++) {
        const c = vec ? vec.get(i) : ret.get!(i);
        results.push({ label: c.label, value: c.value });
        c.delete();
      }
      vec?.delete();

      results.sort((a, b) => b.value - a.value);
      return {
        results,
        anomaly: typeof ret.anomaly === "number" ? ret.anomaly : undefined,
        timingMs: Math.round(performance.now() - started),
      };
    } finally {
      if (ptr) m._free(ptr);
      ret?.delete();
      this.busy = false;
    }
  }
}

let instance: EdgeImpulseClassifier | null = null;

/** Singleton accessor. */
export function getClassifier(): EdgeImpulseClassifier {
  if (!instance) instance = new EdgeImpulseClassifier();
  return instance;
}

/** Default top-1 confidence needed to show a diagnosis (admins can change it: AppSettings). */
export const CONFIDENCE_THRESHOLD = DEFAULT_AI_SETTINGS.minConfidence;
/** Default "unknows" ceiling: at or above it the frame is treated as unclear. */
export const UNKNOWN_MAX_SCORE = DEFAULT_AI_SETTINGS.maxUnknownScore;
export const UNKNOWN_LABEL = "unknows";

export type UncertaintyThresholds = Pick<AiSettings, "minConfidence" | "maxUnknownScore">;

/**
 * True when the result must NOT be shown as a diagnosis: no result, top label is
 * "unknows", top-1 < minConfidence (default 85 %), or the "unknows" score is
 * >= maxUnknownScore (default 5 %) anywhere in the results. The model is forced to pick a
 * citrus class even for faces/rooms, so keep these strict. Thresholds come from the
 * global settings (GET /api/settings) and fall back to the defaults.
 */
export function isUncertain(
  results: ClassificationResult[],
  { minConfidence, maxUnknownScore }: UncertaintyThresholds = DEFAULT_AI_SETTINGS,
) {
  const top = results[0];
  if (!top || top.label === UNKNOWN_LABEL || top.value < minConfidence) return true;
  const unknown = results.find((r) => r.label === UNKNOWN_LABEL);
  return (unknown?.value ?? 0) >= maxUnknownScore;
}
