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
- **No realtime loop** (`requestAnimationFrame`) — float32 model overheats phones. Live
  preview + "สแกนภาพนี้" button only.
- Uncertain = top label `unknows` or confidence `< 0.70` → yellow warning (`isUncertain`).

## Mobile / camera rules

- `getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })` — `ideal`, never `exact`.
- `<video autoPlay playsInline muted>` — all three, or iOS goes fullscreen.
- Always keep the `<input type="file" accept="image/*">` fallback (camera needs HTTPS).
- Use `min-h-[100dvh]`, not `100vh`; controls sit in the bottom thumb zone above `BottomNav`.
- With `cacheComponents`, hidden routes stay mounted in `<Activity>` and effects are
  cleaned up — the camera stream must stop in effect cleanup (it does in `Scanner`).

## Users & auth (Guest / User / Admin)

- Roles: Guest (not logged in: scan + see treatment, cannot save), `USER` (saves own scans,
  sees own history/stats), `ADMIN` (`/admin`: all scans, CSV export, user management).
- Session = HS256 JWT (`jose`) in HttpOnly cookie `somdee_session`, 7 days. `lib/auth.ts`
  (`server-only`) signs/verifies and **re-loads the user from the DB on every request**, so
  role changes and deletions apply immediately. `secure` follows the request protocol so a
  contest laptop on plain HTTP over LAN still works.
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
  api/scans/route.ts                GET own scans+stats, POST (members)
  api/scans/[id]/route.ts           DELETE own (admin: any)
  api/admin/users/route.ts          GET, POST           (admin)
  api/admin/users/[id]/route.ts     PATCH, DELETE       (admin)
  api/admin/scans/route.ts          GET ?userId=&label=  (&format=csv, UTF-8 BOM)
components/
  providers/            LanguageProvider (t, tErr, lang), AuthProvider (user, login…)
  admin/                AdminView, AnalyticsTab, UsersTab, BarList
  Scanner, HistoryView, LoginView, DiseaseLibrary, PageHeader (TH|EN + account chip),
  LocalizedHeader, BottomNav (Admin item only for ADMIN), StatsSummary, TreatmentText, OpenHashTarget
lib/
  edge-impulse.ts       WASM classifier singleton
  auth.ts               JWT session, bcrypt, requireUser/requireAdmin (server-only)
  i18n.ts               TH/EN dictionary, translate, diseaseText, formatDate
  fetcher.ts            api() client helper → throws ApiError(code)
  validation.ts         username/password/name rules (shared)
  scans.ts, admin.ts    Prisma selects + stats helpers (server-only)
  prisma.ts, db-adapter.ts   PrismaClient singleton; applies ?schema= from DATABASE_URL
  api.ts                jsonError(code) / serverError / readJson
  types.ts, ui.ts       Shared DTO types, badge helpers
  generated/prisma/     Generated client (gitignored; `npm install` runs `prisma generate`)
prisma/
  schema.prisma         User (Role enum), Disease (TH+EN), ScanHistory (userId → User, cascade)
  seed.ts               11 classes TH+EN + demo users (upsert, safe to re-run)
prisma.config.ts        Schema path, seed command (tsx), DATABASE_URL
public/model/           ⛔ Edge Impulse model — see rules above
```

## Database

- Local Postgres DB `orange_disease` is **shared with another app** whose tables
  (`farms`, `devices`, `device_assignments`, `device_credentials`, `_prisma_migrations`)
  live in `public`. This app's tables live in schema **`orange_leaf`**
  (`DATABASE_URL=...?schema=orange_leaf`): `User`, `Disease`, `ScanHistory` + enum `Role`.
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

## Testing notes

- Demo accounts: `farmer1` / `123456` (USER), `admin` / `admin1234` (ADMIN), or the
  one-click buttons on `/login`. Test all three levels (guest, user, admin) after auth changes.
- Remove any test users/scans you create (admin API or UI) before finishing.
- The live camera only works over HTTPS or on localhost; over plain HTTP use the upload button.

## Known limitations

- Language is stored in `localStorage`, so pages render in Thai on the server and switch to
  the saved language after hydration (brief flash). Moving the choice to a cookie would
  fix it, but reading it on the server must not break the `cacheComponents` static shell.
- Not yet verified on a real phone: live camera, and login over plain HTTP via the laptop's LAN IP.

