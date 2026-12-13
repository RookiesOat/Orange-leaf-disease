#!/usr/bin/env node
/**
 * Prepare the report pictures that come from outside the app (never overwrites the originals):
 *   - crops the Edge Impulse screenshots in docs/images/ into docs/images/processed/*.png
 *   - makes docs/images/qr-code.png pointing at the live system
 *
 * Usage: node scripts/prepare-images.mjs [url]      (default https://somdee.wr.ac.th)
 * Crops are given as fractions of the source image, so a re-capture at another size still works
 * as long as the page layout is the same. Needs Chrome/Edge (scripts/browser.mjs) and `qrcode`.
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import QRCode from "qrcode";
import { launchBrowser } from "./browser.mjs";

const SRC = path.resolve("docs/images");
const OUT = path.join(SRC, "processed");
const URL_TO_ENCODE = process.argv[2] ?? "https://somdee.wr.ac.th";

/** x, y, w, h as fractions of the source width/height (null = keep the whole image). */
const CROPS = [
  {
    // Data acquisition: drop the project-name bar at the top, the menu on the left and the long
    // sample list at the bottom; keep "DATA COLLECTED 3,792 items", "80% / 20%", Training/Test
    // counts, the first rows of the dataset and the sample leaf.
    src: "Data_acqisition.jpg",
    out: "data-acquisition.png",
    crop: { x: 0.168, y: 0.05, w: 0.832, h: 0.68 },
  },
  { src: "Neural Network settings.jpg", out: "nn-settings.png", crop: { x: 0.0, y: 0.03, w: 1.0, h: 0.97 } },
  { src: "Model_version_float32.jpg", out: "confusion-float32.png", crop: null },
  { src: "Model_version_int8.jpg", out: "confusion-int8.png", crop: null },
  {
    // Model testing: right-hand "Model testing output" panel only (accuracy, metrics, confusion
    // matrix), without the test-data list and the feature explorer.
    src: "Model_testing_output-float32.jpg",
    out: "model-testing-float32.png",
    crop: { x: 0.508, y: 0.077, w: 0.485, h: 0.62 },
  },
  {
    // Live-camera scan on an Android phone (869×1883): drop the phone status bar and the browser
    // URL bar (top 200 px) and the browser toolbar + Android navigation bar (below 1664 px); keep
    // the app header, the camera frame on the orange, the mode / scan buttons and the bottom menu.
    src: "result1.jpg",
    out: "th-scan-live.jpg",
    crop: { x: 0, y: 200 / 1883, w: 1, h: 1464 / 1883 },
  },
  // Diagnosis of the same orange (canker_orange 98.4 %, 27 ms): already app-only, copied as is.
  { src: "result2.jpg", out: "th-result-live.jpg", crop: null },
  // The same two screens with the app in English (869×1883 each): live scan cropped like result1.jpg;
  // the diagnosis (canker_orange 93.8 %, 14 ms) without the phone status bar (top 90 px) and the
  // Android navigation bar (below 1774 px).
  { src: "result1_en.jpg", out: "en-scan-live.jpg", crop: { x: 0, y: 200 / 1883, w: 1, h: 1464 / 1883 } },
  { src: "result2_en.jpg", out: "en-result.jpg", crop: { x: 0, y: 90 / 1883, w: 1, h: 1684 / 1883 } },
];

await mkdir(OUT, { recursive: true });

const browser = await launchBrowser();
try {
  const page = await browser.newPage();
  for (const { src, out, crop } of CROPS) {
    const file = path.join(SRC, src);
    if (!existsSync(file)) {
      console.log(`skip ${src} (not found)`);
      continue;
    }
    const dataUrl = `data:image/jpeg;base64,${(await readFile(file)).toString("base64")}`;
    const png = await page.evaluate(
      async (url, c, type) => {
        const img = new Image();
        img.src = url;
        await img.decode();
        const W = img.naturalWidth;
        const H = img.naturalHeight;
        const r = c ?? { x: 0, y: 0, w: 1, h: 1 };
        const sx = Math.round(r.x * W);
        const sy = Math.round(r.y * H);
        const sw = Math.min(Math.round(r.w * W), W - sx);
        const sh = Math.min(Math.round(r.h * H), H - sy);
        const canvas = document.createElement("canvas");
        canvas.width = sw;
        canvas.height = sh;
        canvas.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
        return { data: canvas.toDataURL(type, 0.92).split(",")[1], w: sw, h: sh };
      },
      dataUrl,
      crop,
      out.endsWith(".jpg") ? "image/jpeg" : "image/png",
    );
    await writeFile(path.join(OUT, out), Buffer.from(png.data, "base64"));
    console.log(`docs/images/processed/${out}  ${png.w}×${png.h}px  (from ${src})`);
  }
} finally {
  await browser.close();
}

// QR code: error correction M, 40 px per module → about 1,300 px wide, sharp at any print size
await QRCode.toFile(path.join(SRC, "qr-code.png"), URL_TO_ENCODE, {
  errorCorrectionLevel: "M",
  margin: 2,
  scale: 40,
  color: { dark: "#000000", light: "#ffffff" },
});
console.log(`docs/images/qr-code.png → ${URL_TO_ENCODE}`);
