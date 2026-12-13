@AGENTS.md

# ส้มดี – Orange Leaf & Fruit Disease Detection

Mobile-first PWA (Android Chrome + iOS Safari) that classifies orange leaves/fruit in the
browser with an Edge Impulse WebAssembly model and shows treatment advice from PostgreSQL.

Stack: Next.js 16.5 (App Router, `cacheComponents` + `partialPrefetching` on), React 19,
TypeScript, Tailwind CSS 4, Prisma 7.10 (`prisma-client` generator + `@prisma/adapter-pg`),
jose (JWT), bcryptjs, lucide-react.

## ⛔ Model files in `public/model/` — rules

- `public/model/edge-impulse-standalone.js` and `public/model/edge-impulse-standalone.wasm`
  are the Edge Impulse export (WebAssembly Browser SIMD, unoptimized float32).
  **Never delete, rename, regenerate, reformat or edit them.** Treat them as vendor binaries.
- They are excluded from ESLint (`eslint.config.mjs`); don't "fix" lint in them.
- They are served with `Cache-Control: public, max-age=31536000, immutable`
  (`next.config.ts` → `headers()` for `/model/:path*`). If the user replaces the model,
  remind them that browsers keep the old copy: they must use a new filename or URL
  (and update `SCRIPT_SRC` in `lib/edge-impulse.ts`).
- Load the model only through `lib/edge-impulse.ts`. It sets `window.Module` **before**
  injecting the script, with `locateFile: (p) => \`/model/${p}\`` so the `.wasm` resolves on any route.
- Class labels compiled into the model (must match `Disease.label` exactly, including the
  typo `unknows`): `Powdery_Mildew`, `Shot_Hole`, `blackspotted_orange`, `canker_leaf`,
  `canker_orange`, `citrus_yellow_leaf`, `fresh_orange`, `green_orange`, `healthy_leaf`,
  `rotten_orange`, `unknows`. Input is 96×96 RGB.

## Inference rules (`lib/edge-impulse.ts`)

- Singleton via `getClassifier()`; `init()` is idempotent and retryable.
- Pre-processing: center-crop to a square → resize to `image_input_width × image_input_height`
  (read from `Module.get_properties()`) → `Float32Array` of `r*65536 + g*256 + b`.
- Every `classify()` must `_free(ptr)`, `delete()` each result item, the classification
  vector and `ret` (iOS Safari memory). Read `Module.HEAPU8` *after* `_malloc`.
- **No realtime loop** (`requestAnimationFrame`, `setInterval`) — float32 model overheats
  phones. Two modes only: Manual (default, "สแกนภาพนี้" button) and Auto (see camera rules).
- `isUncertain(results, thresholds)` is true when: top label is `unknows`, **top-1 <
  `minConfidence`**, or the **`unknows` score >= `maxUnknownScore`** anywhere in the results.
  Thresholds come from the global AI settings (below); defaults **0.85 / 0.05**
  (`DEFAULT_AI_SETTINGS` in `lib/ai-settings.ts`, also `CONFIDENCE_THRESHOLD` /
  `UNKNOWN_MAX_SCORE`). The model is forced to pick a citrus class even for faces/rooms
  (e.g. a face → `canker_orange` 81.5 %), so keep the defaults strict.

## Global AI settings (`AppSettings`, admin-controlled)

- Table `AppSettings` (schema `orange_leaf`), **single row `id = 1`**: `minConfidence`
  (Float, default 0.85, allowed 0.50–0.95), `maxUnknownScore` (Float, default 0.05, allowed
  0.01–0.30), `colorGatekeeperEnabled` (Boolean, default true), `updatedAt`, `updatedById`
  → `User.id` (`onDelete: SetNull`, last admin who saved).
- `lib/ai-settings.ts` (client-safe): types, `DEFAULT_AI_SETTINGS`, `SETTINGS_RANGE`,
  `AI_PRESETS` (Flexible 70 %/15 %, Standard 85 %/5 %, Strict 90 %/3 %),
  `parseAiSettingsInput` (values rounded to 0.01; codes `settings.minConfidence`,
  `settings.maxUnknownScore`, `settings.colorGatekeeper`), `sanitizeAiSettings`.
  `lib/app-settings.ts` (server-only): `getAppSettings()` (defaults when no row) and
  `saveAppSettings()` (upsert, so it works before `db seed`).
- `GET /api/settings` — public, `no-store`: `{ minConfidence, maxUnknownScore,
  colorGatekeeperEnabled, updatedAt }`; never exposes who changed it.
  `GET /api/admin/settings` — admin, adds `updatedBy`. `PATCH /api/admin/settings` — admin,
  partial body, validated server-side, saves `updatedById`, returns the new values.
- `/admin` → "AI Settings" tab (`components/admin/SettingsTab.tsx`): presets, sliders, Color
  Gatekeeper switch, save, reset-to-defaults (fills the form; still needs Save). Call it
  "Confidence Threshold", never "accuracy".
- `Scanner` loads `/api/settings` on open, on `visibilitychange` → visible, and whenever the
  route is re-shown from `<Activity>` (effects re-run, e.g. coming back from `/admin`).
  Load failure keeps the current values (defaults at first). A small badge shows
  `เกณฑ์ ≥ 85%`. Changes reach other users' open tabs on their next reload/re-focus, not live.
- Seed upserts the row with `update: {}` — it never overwrites an admin's values.

## Pre-screening gatekeeper (`lib/image-gatekeeper.ts`)

- `screenImage(source, { skipColor })` runs on the **same centre square** as the model,
  **before** `classify()`; a rejected frame never reaches the WASM model.
  1. Face check — only if `window.FaceDetector` exists (type guard; Shape Detection API is
     missing in most browsers, so this is a bonus, not the main defence). A detector error
     never blocks diagnosis.
  2. HSV colour profile on a 96×96 downsample: leaf green (H 60–165°, S ≥ 18 %, V ≥ 15 %)
     + citrus orange/yellow (H 18–58°, **S ≥ 60 %, V ≥ 45 %**). If their share is
     **< 12 %** (`MIN_CITRUS_RATIO`) → `no_citrus_color`. 12 % is deliberately low so
     powdery-mildew leaves (white patches) and yellowing leaves still pass.
     The orange band was tightened from S ≥ 42 % / V ≥ 25 % because that matched brown
     hair and tanned skin (a face got through as `canker_orange` 91.6 %). Don't loosen it
     without re-testing faces/skin. Known gap: orange-brown wood still passes the colour
     check and relies on `isUncertain`.
- Applies to live camera **and** uploads. The "skip colour filter" checkbox (testing grayscale
  images) bypasses only step 2; face check and `isUncertain` still apply.
- Admins can switch step 2 off for everyone (`AppSettings.colorGatekeeperEnabled`); then the
  checkbox is hidden and the badge says the colour filter is off. Face check still runs.
- Change thresholds only in the constants at the top of the file, and update this section.

## Diagnosis display rules (`Scanner`)

- Rejected frames (`person_detected`, `no_citrus_color`) and uncertain results show **only**
  a warning card: no disease name, top-3 bars, symptoms, treatment or save form, and
  `reject()` clears any diagnosis already on screen (including one from an earlier auto scan).
  Messages: `gate.person` for faces; `gate.noCitrus` for no colour match or uncertain.
- Only accepted diagnoses can be saved (`save()` refuses while `rejection` is set).
- Auto mode shows the warning softly (`gate.autoHint`) and keeps scanning; the typed note is kept.

## Mobile / camera rules

- Initial camera: `getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })`
  — `ideal`, never `exact` for `facingMode`.
- `<video autoPlay playsInline muted>` — all three, or iOS goes fullscreen.
- Always keep the `<input type="file" accept="image/*">` fallback (camera needs HTTPS).
- Use `min-h-[100dvh]`, not `100vh`; controls sit in the bottom thumb zone above `BottomNav`.
- With `cacheComponents`, hidden routes stay mounted in `<Activity>` and effects are
  cleaned up — the camera stream must stop in effect cleanup (it does in `Scanner`).
- **Switch camera** (`Scanner` → `switchCamera` / `openStream`):
  - Button shown only when the camera is on and `enumerateDevices()` (called *after*
    permission is granted, so ids/labels are complete) reports ≥ 2 `videoinput` devices.
  - Touch devices (`(pointer: coarse)`): toggle `facingMode` `{ ideal: "environment" }` ↔
    `{ ideal: "user" }`. Desktops: cycle `deviceId: { exact }` through the webcams; on
    `OverconstrainedError` (unplugged) retry without the deviceId.
  - `openStream` always calls `track.stop()` on every old track **before** opening the
    new stream (phones refuse a second camera otherwise). Keep that order.
  - Front camera (track `facingMode === "user"`) is mirrored in the preview only
    (`-scale-x-100`); the classifier always gets the raw frame.
- **Scan modes**: Manual (default) or Auto.
  - Auto runs only while the camera is on: a sequential `setTimeout` loop that schedules the
    next scan `AUTO_SCAN_DELAY_MS` (1200 ms) *after* the previous `classify()` resolves —
    calls never overlap. Never `requestAnimationFrame` or `setInterval`.
  - The loop effect's cleanup clears the timer when the camera turns off, the mode returns
    to Manual, a save is in progress, or the route is hidden (Activity).
  - Auto keeps the last result and the typed note between scans; the save state resets only
    when the top label changes. `model.notReady` / `model.busy` errors are skipped silently.

## Users & auth (Guest / User / Admin)

- Roles: Guest (not logged in: scan + see treatment, cannot save), `USER` (saves own scans,
  sees own history/stats), `ADMIN` (`/admin`: all scans, CSV export, user management, global AI settings).
- Session = HS256 JWT (`jose`) in HttpOnly cookie `somdee_session`, 7 days. `lib/auth.ts`
  (`server-only`) signs/verifies and **re-loads the user from the DB on every request**, so
  role changes and deletions apply immediately. `secure` follows the browser's protocol
  (reverse-proxy headers included, see Deployment) so HTTPS behind IIS/Cloudflare gets a
  Secure cookie and a contest laptop on plain HTTP over LAN still works.
- **Never call `cookies()` in the root layout** (`cacheComponents`). Client state comes from
  `AuthProvider` → `GET /api/auth/me`. Route handlers read `req.cookies` via
  `getSessionUser` / `requireUser` / `requireAdmin` — every admin route checks role server-side.
- Admin guards: an admin cannot delete or demote their own account.
- Demo one-click login: `POST /api/auth/demo` (only `farmer1` / `admin`) works only when
  `DEMO_LOGIN="1"`. Demo passwords are never sent to the client. Set `"0"` outside contests.
- Env: `AUTH_SECRET` (≥32 chars, required), `DEMO_LOGIN`. See `.env.example`.
- Seed accounts (re-running the seed resets their password/role): `admin` / `admin1234`
  (ADMIN), `farmer1` / `123456` (USER).
- API errors return `{ error: "<code>" }` (e.g. `auth.invalid`), never display text; the
  client translates with `tErr()` → `err.<code>` in `lib/i18n.ts`. Add new codes to both
  languages.

## Two languages (TH / EN)

- All UI text lives in `lib/i18n.ts` (`th` and `en`; TypeScript enforces identical keys).
  Never hard-code user-visible strings in components — add a key and use `t()` from
  `useI18n()` (`components/providers/LanguageProvider.tsx`).
- Language is stored in `localStorage` (`somdee.lang`), default `th`; server render is
  always Thai, then the saved choice applies after hydration.
- Disease content is bilingual in the DB (`nameEn`, `severityEn`, `symptomsEn`,
  `treatmentEn`, `categoryEn`); render via `diseaseText(d, lang)` (falls back to Thai).
  Severity colours are keyed on the Thai `severity` value.
- Server pages that need translated headers use `LocalizedHeader` (message keys);
  data-heavy server pages pass data to a client component that localises (see `/diseases`).

## Project structure

```
app/
  layout.tsx            Root layout: LanguageProvider > AuthProvider, BottomNav
  page.tsx              "/" scan → components/Scanner (guest: login card instead of save)
  login/page.tsx        "/login" → LoginView (login/register tabs + quick demo login)
  history/page.tsx      "/history" → HistoryView (members: stats + own scans; guests: prompt)
  diseases/page.tsx     "/diseases" (server data → DiseaseLibrary client, excludes unknows)
  admin/page.tsx        "/admin" → admin/AdminView (Analytics tab, Users tab)
  manifest.ts, icon.tsx, apple-icon.tsx, icons/[size]/route.tsx   PWA + generated icons
  api/auth/{login,logout,register,me,demo}/route.ts
  api/diseases/route.ts, api/diseases/[label]/route.ts            GET (public)
  api/settings/route.ts             GET global AI settings (public)
  api/scans/route.ts                GET own scans+stats, POST (members)
  api/scans/[id]/route.ts           DELETE own (admin: any)
  api/admin/users/route.ts          GET, POST           (admin)
  api/admin/users/[id]/route.ts     PATCH, DELETE       (admin)
  api/admin/scans/route.ts          GET ?userId=&label=  (&format=csv, UTF-8 BOM)
  api/admin/settings/route.ts       GET, PATCH AI settings (admin)
components/
  providers/            LanguageProvider (t, tErr, lang), AuthProvider (user, login…)
  admin/                AdminView, AnalyticsTab, UsersTab, SettingsTab, BarList
  Scanner, HistoryView, LoginView, DiseaseLibrary, PageHeader (TH|EN + account chip),
  LocalizedHeader, BottomNav (Admin item only for ADMIN), StatsSummary, TreatmentText, OpenHashTarget
lib/
  edge-impulse.ts       WASM classifier singleton, isUncertain (thresholds from AppSettings)
  image-gatekeeper.ts   Pre-screening (FaceDetector + HSV colour) before classify
  auth.ts               JWT session, bcrypt, requireUser/requireAdmin (server-only)
  i18n.ts               TH/EN dictionary, translate, diseaseText, formatDate
  fetcher.ts            api() client helper → throws ApiError(code)
  validation.ts         username/password/name rules (shared)
  scans.ts, admin.ts    Prisma selects + stats helpers (server-only)
  ai-settings.ts        AI settings types/defaults/presets/validation (client-safe)
  app-settings.ts       AppSettings read/upsert (server-only)
  prisma.ts, db-adapter.ts   PrismaClient singleton; applies ?schema= from DATABASE_URL
  api.ts                jsonError(code) / serverError / readJson
  types.ts, ui.ts       Shared DTO types, badge helpers
  generated/prisma/     Generated client (gitignored; `npm install` runs `prisma generate`)
prisma/
  schema.prisma         User (Role enum), Disease (TH+EN), ScanHistory (userId → User, cascade),
                        AppSettings (single row, updatedById → User, SetNull)
  seed.ts               11 classes TH+EN + demo users + AppSettings row (upsert, safe to re-run)
prisma.config.ts        Schema path, seed command (tsx), DATABASE_URL
ecosystem.config.js     PM2 (cluster ×2, port 3344, logs in ./logs/) — see Deployment
docs/
  RESEARCH_SUMMARY.md   Thai summary for the 5-chapter research report (architecture, DB, tests)
  DEPLOY_SERVER_PM2.md  Thai step-by-step guide: Windows Server + PM2 (3344), HTTPS proxy, backup
  REPORT_TH.md          Thai contest report (NEiP17, ch. 1–5 ≤ 20 pages + appendix ≤ 10); [เติมข้อมูล: …] = to fill
  REPORT_TH.docx        Generated from REPORT_TH.md — don't edit by hand, rebuild instead
  REPORT_EN.md / .docx  English contest report (the one submitted; same data as REPORT_TH.md — keep both in
                        sync). Build with `node scripts/build-docx.mjs en` (front matter i, ii, iii)
  images/               Report pictures: *-diagram.png / report-*.png (rendered Mermaid), th/ and en/
                        phone screenshots, Edge Impulse captures (*.jpg, originals — never overwrite)
                        → processed/*.png crops, qr-code.png (https://somdee.wr.ac.th)
  sample-photos/        Optional real citrus photos for result.png (non-citrus-*.jpg = warning test)
scripts/build-docx.mjs  Markdown → Word (A4, 2 cm, TH SarabunPSK 16/18 pt, 1.15, page no. top right):
                        `node scripts/build-docx.mjs [th|en]`. Embeds ![alt](images/x.png "h=CM") (consecutive
                        lines = one row) and <!-- diagram: NAME --> mermaid blocks; missing file → dashed box
scripts/render-diagrams.mjs   Mermaid blocks tagged <!-- diagram: NAME [h=CM] --> → docs/images/NAME.png
scripts/capture-screenshots.mjs  390×844 @2x TH+EN screenshots via `next start` :3457 (run `npm run build`
                        first) and demo login; saves 2 example scans for farmer1 and deletes them again
scripts/prepare-images.mjs  Crops the Edge Impulse .jpg captures and result1/2.jpg (phone photos) into docs/images/processed/ and
                        writes docs/images/qr-code.png (`qrcode` devDependency)
scripts/browser.mjs     Finds the installed Chrome/Edge for puppeteer-core (devDependency; CHROME_PATH)
public/model/           ⛔ Edge Impulse model — see rules above
```

## Database

- Local Postgres DB `orange_disease` is **shared with another app** whose tables
  (`farms`, `devices`, `device_assignments`, `device_credentials`, `_prisma_migrations`)
  live in `public`. This app's tables live in schema **`orange_leaf`**
  (`DATABASE_URL=...?schema=orange_leaf`): `User`, `Disease`, `ScanHistory`, `AppSettings` + enum `Role`.
- Never run `prisma db push --accept-data-loss` or `prisma migrate reset`, and never point
  this app at the `public` schema — it would drop the other app's tables. Ask first before
  any schema push **and** before `db seed`.
- Before asking, preview the exact SQL (read-only) and show the user whether it is additive:
  `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`.
  New columns on existing tables need a `@default(...)` or must be optional.
- Stay on Prisma 7.x (`prisma` and `@prisma/client` same version). `prisma@8` RC is a
  different CLI without `generate`/`db push`.
- GET route handlers and DB-reading server components call `await connection()` first so
  nothing queries the DB at build time.

## Commands

```bash
npm run dev
npx tsc --noEmit        # or npm run typecheck
npm run lint
npm run build
npx prisma generate
npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script  # preview
npx prisma db push      # ask first (see Database)
npx prisma db seed      # ask first
npx next typegen        # regenerate RouteContext types after adding routes (tsc needs them)
```

### Deploy / reload with PM2 (Windows server, port 3344)

```bash
npm ci                              # also runs prisma generate (postinstall)
npm run build
pm2 start ecosystem.config.js       # first time: 2 cluster instances on 0.0.0.0:3344
pm2 reload orange-leaf-disease      # after each new build: zero-downtime reload
pm2 save                            # remember the process list (restore with pm2 resurrect)
pm2 logs orange-leaf-disease        # or ./logs/pm2-out.log, ./logs/pm2-error.log
```

## Deployment (PM2 + reverse proxy)

- `ecosystem.config.js` (CommonJS, has its own ESLint override): app `orange-leaf-disease`,
  `script: ./node_modules/next/dist/bin/next` run by Node directly (never `npm start`: on
  Windows that spawns cmd.exe windows and breaks cluster mode), `args: start -p 3344 -H
  0.0.0.0`, cluster × 2, `max_memory_restart: 512M`, logs in `./logs/` (gitignored, folder
  created by the config). Port **3344** because 3000 belongs to another app on the server.
- **No secrets in the ecosystem file.** `.env` (`DATABASE_URL`, `AUTH_SECRET`,
  `DEMO_LOGIN`) is loaded by Next.js from `cwd` (pinned to the project folder). After editing
  `.env`, run `pm2 reload orange-leaf-disease`. Set `DEMO_LOGIN="0"` on a public server.
- Always `npm run build` before `pm2 reload`; `next start` serves the existing `.next`.
- HTTPS is terminated at the proxy (IIS ARR / Cloudflare). The live camera needs the page on
  `https://`; Node itself stays plain HTTP on 3344. Keep 3344 closed in the firewall to the
  internet if all traffic goes through the proxy.
- Session cookie `Secure` flag: `isHttps(req)` in `lib/auth.ts` is true if **any** of
  `X-Forwarded-Proto: https` (first hop), `Forwarded: proto=https`, Cloudflare `CF-Visitor`,
  IIS `X-ARR-SSL` or the request protocol says HTTPS. Not "first header wins": Next.js adds
  `X-Forwarded-Proto: http` itself when the proxy sends none. Logout clears the cookie with
  the same `Secure` value.

## Testing notes

- Demo accounts: `farmer1` / `123456` (USER), `admin` / `admin1234` (ADMIN), or the
  one-click buttons on `/login`. Test all three levels (guest, user, admin) after auth changes.
- Remove any test users/scans you create (admin API or UI) before finishing.
- The live camera only works over HTTPS or on localhost; over plain HTTP use the upload button.
- The in-app browser has no real camera: test camera switching / auto scan by stubbing
  `navigator.mediaDevices.getUserMedia` + `enumerateDevices` with a `canvas.captureStream()`
  track (override `getSettings()` to report `deviceId`/`facingMode`), and count
  `Module.run_classifier` calls to check the auto-scan gap (~1.2 s) and that the loop stops
  on Manual, camera off and route change.
- Gatekeeper regression set (upload synthetic images via the file input): face with brown
  hair, tanned skin and a plain wall must be rejected **without** running the model; green
  leaf, powdery-mildew leaf, yellow leaf, bright/shaded orange and pale tangerine must
  still be diagnosed; a grayscale leaf is rejected unless "skip colour filter" is ticked.

## Known limitations

- Language is stored in `localStorage`, so pages render in Thai on the server and switch to
  the saved language after hydration (brief flash). Moving the choice to a cookie would
  fix it, but reading it on the server must not break the `cacheComponents` static shell.
- Not yet verified on a real phone: live camera, front/back switching and front-camera
  mirroring, auto scan heat/battery, and login over plain HTTP via the laptop's LAN IP.
- Gatekeeper thresholds were tuned on synthetic images only. Real light, shadow and skin
  tones may need re-tuning: a very dark orange can fail V ≥ 45 %, and orange-brown wood
  passes the colour check (only `isUncertain` stops it). `FaceDetector` is unavailable in
  most browsers, so the colour check is the main person filter.

