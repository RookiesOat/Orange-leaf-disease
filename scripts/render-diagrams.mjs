#!/usr/bin/env node
/**
 * Render Mermaid diagrams to high-resolution PNGs in docs/images/ (white background, Thai font,
 * 3× scale for A4 printing). A ```mermaid block is rendered when the line just above it is
 *   <!-- diagram: NAME -->      → docs/images/NAME.png
 * Sources: docs/RESEARCH_SUMMARY.md (arch-diagram, pipeline-diagram, er-diagram — the detailed
 * versions) and docs/REPORT_*.md (the simplified diagrams used in the contest report).
 * scripts/build-docx.mjs embeds docs/images/NAME.png in place of the block when the file exists.
 *
 * Usage: node scripts/render-diagrams.mjs
 * Needs Chrome or Edge installed (see scripts/browser.mjs) and the `mermaid` devDependency.
 */
import { existsSync } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { launchBrowser } from "./browser.mjs";

const require = createRequire(import.meta.url);
const SOURCES = ["docs/RESEARCH_SUMMARY.md", "docs/REPORT_TH.md", "docs/REPORT_EN.md"];
const OUT_DIR = path.resolve("docs/images");
const SCALE = 3;
// TH Sarabun New ships with Windows Office installs; Leelawadee UI / Noto Sans Thai are fallbacks.
const FONT_STACK = '"TH Sarabun New", "TH SarabunPSK", "Noto Sans Thai", "Leelawadee UI", sans-serif';

const diagrams = new Map(); // name → mermaid source (first definition wins)
for (const src of SOURCES) {
  if (!existsSync(src)) continue;
  const md = (await readFile(src, "utf8")).replace(/\r\n/g, "\n");
  for (const m of md.matchAll(/<!--\s*diagram:\s*([\w-]+)(?:\s+h=[\d.]+)?\s*-->\s*\n```mermaid\n([\s\S]*?)```/g)) {
    if (!diagrams.has(m[1])) diagrams.set(m[1], m[2]);
  }
}
if (diagrams.size === 0) throw new Error("No <!-- diagram: NAME --> mermaid blocks found");

await mkdir(OUT_DIR, { recursive: true });
const browser = await launchBrowser();
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1800, height: 1200, deviceScaleFactor: SCALE });
  await page.setContent(
    `<!doctype html><html><head><meta charset="utf-8"><style>
       html,body{margin:0;background:#fff}
       #out{display:inline-block;padding:24px;background:#fff}
     </style></head><body><div id="out"></div></body></html>`,
  );
  await page.addScriptTag({ path: require.resolve("mermaid/dist/mermaid.min.js") });
  await page.evaluate((fontFamily) => {
    window.mermaid.initialize({
      startOnLoad: false,
      theme: "base",
      securityLevel: "strict",
      fontFamily,
      themeVariables: {
        fontFamily,
        fontSize: "22px",
        background: "#ffffff",
        primaryColor: "#eef7e8",
        primaryBorderColor: "#3f7d2a",
        primaryTextColor: "#1b1b1b",
        lineColor: "#555555",
        secondaryColor: "#fff3e0",
        tertiaryColor: "#f7f7f7",
        clusterBkg: "#fafafa",
        clusterBorder: "#9e9e9e",
      },
      flowchart: { htmlLabels: true, curve: "basis", padding: 12, useMaxWidth: false, wrappingWidth: 520, rankSpacing: 30, nodeSpacing: 40 },
      er: { useMaxWidth: false, wrappingWidth: 520 },
    });
  }, FONT_STACK);
  await page.evaluate(() => document.fonts.ready);

  let i = 0;
  for (const [name, code] of diagrams) {
    i++;
    const size = await page.evaluate(async (code, id) => {
      const { svg } = await window.mermaid.render(id, code);
      const out = document.getElementById("out");
      out.innerHTML = svg;
      const el = out.querySelector("svg");
      el.style.maxWidth = "none"; // keep the natural size; the screenshot scale gives the resolution
      const box = out.getBoundingClientRect();
      return { w: Math.ceil(box.width), h: Math.ceil(box.height) };
    }, code, `d${i}`);
    await page.setViewport({ width: Math.max(size.w, 200), height: Math.max(size.h, 200), deviceScaleFactor: SCALE });
    const file = path.join(OUT_DIR, `${name}.png`);
    await (await page.$("#out")).screenshot({ path: file, omitBackground: false });
    console.log(`${path.relative(process.cwd(), file)}  ${size.w * SCALE}×${size.h * SCALE}px`);
  }
} finally {
  await browser.close();
}
