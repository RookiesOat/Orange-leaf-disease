# ส้มดี – Orange Leaf & Fruit Disease Detection

Next.js 16 (App Router) + Prisma 7 (PostgreSQL) + Edge Impulse WebAssembly. Mobile-first PWA.

## Setup

```bash
npm install                # also runs `prisma generate` (postinstall)
cp .env.example .env       # set DATABASE_URL (tables live in the `orange_leaf` schema via ?schema=)
npx prisma db push         # create tables
npx prisma db seed         # insert the 11 disease classes (Thai)
npm run dev
```

- Live camera needs HTTPS (or localhost). Over plain HTTP use the "ถ่าย/เลือกรูป" button.
- Model files live in `public/model/` and are served with a 1-year immutable cache —
  rename them (or change the URL) when you replace the model.

## Structure

- `lib/edge-impulse.ts` – singleton WASM loader, center-crop pre-processing, classify()
- `prisma/schema.prisma`, `prisma/seed.ts`, `prisma.config.ts`
- `app/api/diseases`, `app/api/diseases/[label]`, `app/api/scans`, `app/api/scans/[id]`
- `app/page.tsx` (scan), `app/history`, `app/diseases`, `app/manifest.ts`
