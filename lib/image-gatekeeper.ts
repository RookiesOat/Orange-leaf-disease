/**
 * Pre-screening gatekeeper: cheap checks on the same centre square the model sees,
 * run BEFORE the WASM classifier so obvious non-citrus frames never get a disease label.
 *
 *  1. Face detection (only where the browser ships `window.FaceDetector`).
 *  2. HSV colour profile: share of leaf-green + citrus orange/yellow pixels.
 */

export type GateReason = "person_detected" | "no_citrus_color";

export type GateResult =
  | { valid: true; citrusRatio: number | null }
  | { valid: false; reason: GateReason; citrusRatio: number | null };

export type GateOptions = {
  /** Skip the colour check (testing grayscale images). Face detection still runs. */
  skipColor?: boolean;
};

/* ---- Thresholds (keep CLAUDE.md in sync) ---- */
export const LEAF_GREEN = { hueMin: 60, hueMax: 165, satMin: 0.18, valMin: 0.15 };
/**
 * S >= 60 % and V >= 45 % (not 42 % / 25 %): the looser band matched dark-brown hair and
 * tanned skin (a face scored 23 % and was diagnosed as canker_orange 91.6 %). Oranges,
 * shaded oranges, pale tangerines and yellowing leaves still score ~36–38 %.
 */
export const CITRUS_ORANGE = { hueMin: 18, hueMax: 58, satMin: 0.6, valMin: 0.45 };
/** Minimum share of (green + orange/yellow) pixels in the centre square. */
export const MIN_CITRUS_RATIO = 0.12;

const COLOR_SAMPLE_SIZE = 96; // px, centre square downsampled for the colour scan
const FACE_SAMPLE_SIZE = 320; // px, large enough for FaceDetector to find a face

/* ---- Shape Detection API (not in lib.dom.d.ts) ---- */
type DetectedFace = { boundingBox: DOMRectReadOnly };
type FaceDetectorInstance = { detect(image: ImageBitmapSource): Promise<DetectedFace[]> };
type FaceDetectorCtor = new (opts?: { fastMode?: boolean; maxDetectedFaces?: number }) => FaceDetectorInstance;

function hasFaceDetector(w: Window): w is Window & { FaceDetector: FaceDetectorCtor } {
  return typeof (w as Window & { FaceDetector?: unknown }).FaceDetector === "function";
}

let faceDetector: FaceDetectorInstance | null | undefined; // undefined = not tried yet

function getFaceDetector(): FaceDetectorInstance | null {
  if (faceDetector !== undefined) return faceDetector;
  try {
    faceDetector = hasFaceDetector(window) ? new window.FaceDetector({ fastMode: true, maxDetectedFaces: 1 }) : null;
  } catch {
    faceDetector = null; // constructor can throw NotSupportedError on some platforms
  }
  return faceDetector;
}

export function faceDetectionSupported() {
  return typeof window !== "undefined" && getFaceDetector() !== null;
}

/* ---- helpers ---- */
const canvases = new Map<number, HTMLCanvasElement>();

function sourceSize(source: HTMLVideoElement | HTMLImageElement) {
  return source instanceof HTMLVideoElement
    ? { w: source.videoWidth, h: source.videoHeight }
    : { w: source.naturalWidth, h: source.naturalHeight };
}

/** Draw the centre square of the source onto a size×size canvas (same crop as the classifier). */
function centreSquare(source: HTMLVideoElement | HTMLImageElement, size: number) {
  const { w, h } = sourceSize(source);
  if (!w || !h) throw new Error("model.notReady");
  let canvas = canvases.get(size);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    canvases.set(size, canvas);
  }
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas 2D is not supported");
  const side = Math.min(w, h);
  ctx.drawImage(source, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size);
  return { canvas, ctx };
}

/** RGB (0–255) → HSV with hue in degrees and s/v in 0–1. */
export function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let hue = 0;
  if (d !== 0) {
    if (max === rn) hue = 60 * (((gn - bn) / d) % 6);
    else if (max === gn) hue = 60 * ((bn - rn) / d + 2);
    else hue = 60 * ((rn - gn) / d + 4);
  }
  if (hue < 0) hue += 360;
  return [hue, max === 0 ? 0 : d / max, max];
}

const inBand = (h: number, s: number, v: number, band: typeof LEAF_GREEN) =>
  h >= band.hueMin && h <= band.hueMax && s >= band.satMin && v >= band.valMin;

/** Share (0–1) of pixels that look like citrus leaf green or citrus fruit orange/yellow. */
export function citrusColorRatio(data: Uint8ClampedArray) {
  let hits = 0;
  const total = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    const [h, s, v] = rgbToHsv(data[i], data[i + 1], data[i + 2]);
    if (inBand(h, s, v, LEAF_GREEN) || inBand(h, s, v, CITRUS_ORANGE)) hits++;
  }
  return total ? hits / total : 0;
}

/** Run the gatekeeper on the centre square of a video frame or image. */
export async function screenImage(
  source: HTMLVideoElement | HTMLImageElement,
  { skipColor = false }: GateOptions = {},
): Promise<GateResult> {
  // 1) Person check
  const detector = getFaceDetector();
  if (detector) {
    try {
      const { canvas } = centreSquare(source, FACE_SAMPLE_SIZE);
      const faces = await detector.detect(canvas);
      if (faces.length > 0) return { valid: false, reason: "person_detected", citrusRatio: null };
    } catch (e) {
      if (e instanceof Error && e.message === "model.notReady") throw e;
      // Detector failures must never block diagnosis; fall through to the colour check.
    }
  }

  // 2) Colour profile
  if (skipColor) return { valid: true, citrusRatio: null };
  const { ctx } = centreSquare(source, COLOR_SAMPLE_SIZE);
  const ratio = citrusColorRatio(ctx.getImageData(0, 0, COLOR_SAMPLE_SIZE, COLOR_SAMPLE_SIZE).data);
  return ratio < MIN_CITRUS_RATIO
    ? { valid: false, reason: "no_citrus_color", citrusRatio: ratio }
    : { valid: true, citrusRatio: ratio };
}
