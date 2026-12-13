#!/usr/bin/env node
/**
 * Capture phone-size screenshots of the running web app for the contest report, in Thai and English:
 *   docs/images/th/*.png and docs/images/en/*.png   (390×844 viewport, deviceScaleFactor 2)
 *
 *   scan.png             scan page as it opens (threshold badge visible)
 *   result.png           diagnosis of a real photo from docs/sample-photos/ (skipped when there is none)
 *   warning.png          warning card for a non-citrus image (docs/sample-photos/non-citrus*.* or a
 *                        generated plain wall)
 *   history.png          farmer1's history with stats (2 example scans are saved, then deleted)
 *   diseases.png         disease library with one disease opened
 *   admin-analytics.png, admin-users.png, admin-settings.png   the 3 admin tabs
 *
 * Usage:
 *   npm run build && node scripts/capture-screenshots.mjs        starts `next start` on port 3457
 *   BASE_URL=http://localhost:3000 node scripts/capture-screenshots.mjs   use a server already running
 *
 * Logs in with the one-click demo accounts (POST /api/auth/demo), so DEMO_LOGIN="1" is required and
 * no password is used. The example scans it saves for farmer1 are deleted again before it exits.
 * sample photos: put citrus leaf/fruit photos in docs/sample-photos/ (jpg/png/webp); name non-citrus
 * test photos non-citrus-*.jpg. The first citrus photo that the app accepts becomes result.png.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { launchBrowser } from "./browser.mjs";

const PORT = 3457;
const OUT = path.resolve("docs/images");
const SAMPLES = path.resolve("docs/sample-photos");
const VIEWPORT = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const LANGS = ["th", "en"];
const TEXT = {
  th: { result: "ผลการวินิจฉัย", rejected: "ยังวินิจฉัยไม่ได้", notes: ["แปลง A แถวที่ 3 ต้นที่ 12", "แปลง B แถวที่ 1 ต้นที่ 5"] },
  en: { result: "Diagnosis", rejected: "Can't diagnose yet", notes: ["Plot A, Row 3, Tree 12", "Plot B, Row 1, Tree 5"] },
};
// example scans saved for the history / analytics screenshots, deleted at the end
const EXAMPLE_SCANS = [
  { diseaseLabel: "canker_leaf", confidence: 0.94, topResults: [{ label: "canker_leaf", value: 0.94 }, { label: "Shot_Hole", value: 0.04 }, { label: "healthy_leaf", value: 0.01 }] },
  { diseaseLabel: "healthy_leaf", confidence: 0.98, topResults: [{ label: "healthy_leaf", value: 0.98 }, { label: "citrus_yellow_leaf", value: 0.01 }, { label: "Powdery_Mildew", value: 0.01 }] },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);

/* ---------- server ---------- */
async function reachable(url) {
  try {
    const r = await fetch(new URL("/api/settings", url), { signal: AbortSignal.timeout(3000) });
    return r.ok;
  } catch {
    return false;
  }
}

async function startServer() {
  if (process.env.BASE_URL) {
    if (!(await reachable(process.env.BASE_URL))) throw new Error(`BASE_URL ${process.env.BASE_URL} is not answering`);
    return { base: process.env.BASE_URL, stop: async () => {} };
  }
  if (!existsSync(".next/BUILD_ID")) throw new Error("No production build: run `npm run build` first, or set BASE_URL");
  const base = `http://localhost:${PORT}`;
  const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], { stdio: "ignore" });
  for (let i = 0; i < 60 && !(await reachable(base)); i++) await sleep(1000);
  if (!(await reachable(base))) {
    child.kill();
    throw new Error("next start did not come up");
  }
  log(`server: next start on ${base} (pid ${child.pid})`);
  return {
    base,
    stop: async () => {
      child.kill();
      await sleep(500);
    },
  };
}

/* ---------- page helpers ---------- */
async function newPage(browser, base, lang) {
  const context = await browser.createBrowserContext(); // own cookies per account
  const page = await context.newPage();
  await page.setViewport(VIEWPORT);
  await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
  await page.evaluateOnNewDocument((l) => localStorage.setItem("somdee.lang", l), lang);
  await page.goto(base, { waitUntil: "networkidle0" });
  return { page, context };
}

async function api(page, url, method = "GET", body) {
  return page.evaluate(
    async (u, m, b) => {
      const r = await fetch(u, { method: m, headers: b ? { "Content-Type": "application/json" } : {}, body: b ? JSON.stringify(b) : undefined });
      return { status: r.status, data: await r.json().catch(() => null) };
    },
    url,
    method,
    body,
  );
}

async function login(page, account) {
  const r = await api(page, "/api/auth/demo", "POST", { account });
  if (r.status !== 200) throw new Error(`demo login ${account} failed (${r.status} ${r.data?.error ?? ""}); is DEMO_LOGIN="1"?`);
}

// The seeded demo accounts have Thai full names and a Thai farm name (prisma/seed.ts). The English screenshots go into
// the English report, so show those names in English there. This only changes the text on
// the page before the screenshot; nothing in the database is touched.
const ENGLISH_NAMES = {
  "ผู้ดูแลระบบ (Admin)": "System Administrator",
  "สมชาย รักสวนส้ม": "Somchai Raksuanson",
  "สวนส้มสายน้ำผึ้งแปลง A": "Sai Nam Phueng Orange Orchard, Plot A",
};

async function shot(page, file) {
  await sleep(400); // let fonts / transitions settle
  if (path.basename(path.dirname(file)) === "en") {
    await page.evaluate((names) => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        for (const [th, en] of Object.entries(names)) if (n.nodeValue.includes(th)) n.nodeValue = n.nodeValue.replaceAll(th, en);
      }
    }, ENGLISH_NAMES);
  }
  await page.screenshot({ path: file });
  log("  ", path.relative(process.cwd(), file));
}

async function goto(page, base, route) {
  await page.goto(new URL(route, base).href, { waitUntil: "networkidle0" });
  await page.evaluate(() => window.scrollTo(0, 0));
}

const hasText = (page, text, timeout = 30000) =>
  page.waitForFunction((t) => document.body.innerText.includes(t), { timeout }, text).then(
    () => true,
    () => false,
  );

/** Upload a file through the scanner's file input and wait for a result or a warning. */
async function upload(page, file, lang) {
  const input = await page.$('input[type="file"]');
  await input.uploadFile(file);
  const t = TEXT[lang];
  await page.waitForFunction(
    (a, b) => document.body.innerText.includes(a) || document.body.innerText.includes(b),
    { timeout: 60000 },
    t.result,
    t.rejected,
  );
  await sleep(800); // treatment text loads from the API after the result appears
  return page.evaluate((b) => !document.body.innerText.includes(b), t.rejected);
}

/** Scroll so the element containing `text` starts near the top of the screen. */
async function scrollToText(page, text, offset = 70) {
  await page.evaluate(
    (t, off) => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        if (walker.currentNode.textContent.includes(t)) {
          const el = walker.currentNode.parentElement;
          window.scrollBy(0, el.getBoundingClientRect().top - off);
          return;
        }
      }
    },
    text,
    offset,
  );
}

/** A plain beige "wall" PNG made in the browser, for the warning card when no sample is given. */
async function makeWallImage(browser) {
  const page = await browser.newPage();
  const b64 = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 800;
    c.height = 800;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 800, 800);
    grad.addColorStop(0, "#d9d2c5");
    grad.addColorStop(1, "#c9c1b3");
    g.fillStyle = grad;
    g.fillRect(0, 0, 800, 800);
    return c.toDataURL("image/png").split(",")[1];
  });
  await page.close();
  const file = path.join(os.tmpdir(), "somdee-wall.png");
  await writeFile(file, Buffer.from(b64, "base64"));
  return file;
}

/* ---------- main ---------- */
const samples = existsSync(SAMPLES)
  ? (await readdir(SAMPLES)).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort().map((f) => path.join(SAMPLES, f))
  : [];
const citrusPhotos = samples.filter((f) => !/^non-?citrus/i.test(path.basename(f)));
const nonCitrusPhotos = samples.filter((f) => /^non-?citrus/i.test(path.basename(f)));

const server = await startServer();
const browser = await launchBrowser();
const created = []; // ids of example scans still to delete
let cleanupPage = null;
const deleteExamples = async () => {
  while (created.length) {
    const id = created.pop();
    const r = await api(cleanupPage, `/api/scans/${id}`, "DELETE");
    log(`   deleted example scan ${id}: ${r.status}`);
  }
};
const missing = [];
try {
  const wall = nonCitrusPhotos[0] ?? (await makeWallImage(browser));

  // farmer1's page: saves the example scans (in each language's note) and deletes them again
  cleanupPage = (await newPage(browser, server.base, "th")).page;
  await login(cleanupPage, "farmer1");

  for (const lang of LANGS) {
    const dir = path.join(OUT, lang);
    await mkdir(dir, { recursive: true });
    log(`[${lang}]`);

    // guest: scan page, diagnosis, warning, disease library
    {
      const { page, context } = await newPage(browser, server.base, lang);
      await hasText(page, "≥"); // threshold badge from /api/settings
      await shot(page, path.join(dir, "scan.png"));

      let done = false;
      for (const photo of citrusPhotos) {
        await goto(page, server.base, "/");
        if (await upload(page, photo, lang)) {
          await scrollToText(page, TEXT[lang].result, 12);
          await shot(page, path.join(dir, "result.png"));
          log(`     (from ${path.basename(photo)})`);
          done = true;
          break;
        }
        log(`   ${path.basename(photo)}: not accepted by the app, trying the next photo`);
      }
      if (!done) {
        await rm(path.join(dir, "result.png"), { force: true });
        missing.push(`${lang}/result.png (no citrus photo in docs/sample-photos/ was accepted)`);
      }

      await goto(page, server.base, "/");
      await upload(page, wall, lang);
      await scrollToText(page, TEXT[lang].rejected, 230);
      await shot(page, path.join(dir, "warning.png"));

      await goto(page, server.base, "/diseases");
      await page.evaluate(() => {
        const d = document.querySelector("li#canker_leaf details") ?? document.querySelector("details");
        d.open = true;
        d.closest("li").scrollIntoView({ block: "start" });
        window.scrollBy(0, -12);
      });
      await shot(page, path.join(dir, "diseases.png"));
      await context.close();
    }

    for (const [i, scan] of EXAMPLE_SCANS.entries()) {
      const r = await api(cleanupPage, "/api/scans", "POST", { ...scan, note: TEXT[lang].notes[i] });
      if (r.status !== 201) throw new Error(`saving example scan failed (${r.status} ${r.data?.error ?? ""})`);
      created.push(r.data.id);
    }
    log(`   saved ${EXAMPLE_SCANS.length} example scans for farmer1`);

    // member: history with stats
    {
      const { page, context } = await newPage(browser, server.base, lang);
      await login(page, "farmer1");
      await goto(page, server.base, "/history");
      await hasText(page, TEXT[lang].notes[0]);
      await shot(page, path.join(dir, "history.png"));
      await context.close();
    }

    // admin: the 3 tabs
    {
      const { page, context } = await newPage(browser, server.base, lang);
      await login(page, "admin");
      await goto(page, server.base, "/admin");
      await page.waitForSelector('[role="tab"]');
      for (const [i, name] of ["admin-analytics", "admin-users", "admin-settings"].entries()) {
        await page.evaluate((n) => document.querySelectorAll('[role="tab"]')[n].click(), i);
        await page.waitForNetworkIdle({ idleTime: 500 });
        await page.evaluate(() => window.scrollTo(0, 0));
        await shot(page, path.join(dir, `${name}.png`));
      }
      await context.close();
    }
    await deleteExamples();
  }
} finally {
  if (cleanupPage) {
    await deleteExamples().catch((e) => log(`WARNING: cleanup failed: ${e.message}`));
    const left = await api(cleanupPage, "/api/scans");
    const notes = Object.values(TEXT).flatMap((t) => t.notes);
    const stillThere = (left.data?.items ?? []).filter((s) => notes.includes(s.note));
    log(stillThere.length ? `WARNING: ${stillThere.length} example scans are still in the database` : "example scans removed");
  }
  await browser.close();
  await server.stop();
}
if (missing.length) log(`not captured: ${missing.join("; ")}`);
