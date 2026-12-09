@AGENTS.md

# ส้มดี – Orange Leaf & Fruit Disease Detection

Mobile-first PWA (Android Chrome + iOS Safari) that classifies orange leaves/fruit in the
browser with an Edge Impulse WebAssembly model and shows treatment advice from PostgreSQL.

Stack: Next.js 16.5 (App Router, `cacheComponents` + `partialPrefetching` on), React 19,
TypeScript, Tailwind CSS 4, Prisma 7.10 (`prisma-client` generator + `@prisma/adapter-pg`),
lucide-react.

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

## Project structure

```
app/
  layout.tsx            Root layout, Noto Sans Thai, viewport (viewportFit cover), BottomNav
  page.tsx              "/" scan page → components/Scanner
  history/page.tsx      "/history" → components/HistoryList (filter chips, delete)
  diseases/page.tsx     "/diseases" knowledge base (server component, Suspense, excludes unknows)
  manifest.ts           PWA manifest (standalone)
  icon.tsx, apple-icon.tsx, icons/[size]/route.tsx   Generated PNG icons (lib/app-icon.tsx)
  api/diseases/route.ts            GET  (?excludeUnknown=1)
  api/diseases/[label]/route.ts    GET
  api/scans/route.ts               GET (?label=&limit=), POST (validated)
  api/scans/[id]/route.ts          DELETE
components/              Scanner, HistoryList, BottomNav, PageHeader, TreatmentText, OpenHashTarget
lib/
  edge-impulse.ts        WASM classifier singleton
  prisma.ts              PrismaClient singleton
  db-adapter.ts          PrismaPg adapter; applies ?schema= from DATABASE_URL
  api.ts                 jsonError / serverError (maps P2021, P1001…)
  types.ts, ui.ts        Shared DTO types, badge/format helpers
  generated/prisma/      Generated client (gitignored; `npm install` runs `prisma generate`)
prisma/
  schema.prisma          Disease (label unique), ScanHistory (FK diseaseLabel → Disease.label)
  seed.ts                11 classes in Thai (upsert, safe to re-run)
prisma.config.ts         Schema path, seed command (tsx), DATABASE_URL
public/model/            ⛔ Edge Impulse model — see rules above
```

## Database

- Local Postgres DB `orange_disease` is **shared with another app** whose tables
  (`farms`, `devices`, `device_assignments`, `device_credentials`, `_prisma_migrations`)
  live in `public`. This app's tables live in schema **`orange_leaf`**
  (`DATABASE_URL=...?schema=orange_leaf`).
- Never run `prisma db push --accept-data-loss` or `prisma migrate reset`, and never point
  this app at the `public` schema — it would drop the other app's tables. Ask first before
  any schema push.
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
npx prisma db push      # ask first (see Database)
npx prisma db seed
```
