/**
 * Shared helper for the documentation scripts (render-diagrams.mjs, capture-screenshots.mjs):
 * launches the Chrome or Edge that is already installed on the machine through puppeteer-core,
 * so no browser download is needed. Override the path with CHROME_PATH.
 */
import { existsSync } from "node:fs";
import puppeteer from "puppeteer-core";

const CANDIDATES = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter(Boolean);

export function findBrowser() {
  const found = CANDIDATES.find((p) => existsSync(p));
  if (!found) throw new Error("Chrome/Edge not found. Set CHROME_PATH to the browser executable.");
  return found;
}

export function launchBrowser() {
  return puppeteer.launch({ executablePath: findBrowser(), headless: true, args: ["--no-first-run", "--hide-scrollbars"] });
}
