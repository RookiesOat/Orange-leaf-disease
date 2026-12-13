# สรุปโครงงาน "ส้มดี – Orange Leaf & Fruit Disease Detection" สำหรับเขียนรายงานวิจัย 5 บท

> เอกสารนี้สรุปจากซอร์สโค้ดจริงของโปรเจกต์ (สถานะ ณ commit `e149134` บน branch `main`)
> ทุกชื่อไฟล์ เลขเวอร์ชัน และพารามิเตอร์อ้างอิงจากไฟล์ในโปรเจกต์โดยตรง
> ยกเว้น **ตัวเลขประสิทธิภาพโมเดลในหัวข้อ 4.1** ซึ่งมาจากหน้า Model testing / Validation ของ
> Edge Impulse Studio (ไม่ได้อยู่ในซอร์สโค้ด) ผู้วิจัยควรแนบภาพหน้าจอจาก Edge Impulse ประกอบ

---

## 1. ข้อมูลพื้นฐานและขอบเขตระบบ (บทที่ 1: บทนำ)

### 1.1 ชื่อระบบ

- ภาษาไทย: **ส้มดี – ระบบตรวจวินิจฉัยโรคใบและผลส้มด้วยปัญญาประดิษฐ์บนมือถือ**
- ภาษาอังกฤษ: **SomDee – Orange Leaf & Fruit Disease Detection**
- ชื่อแอปใน PWA manifest (`app/manifest.ts`): `ส้มดี – ตรวจโรคใบและผลส้ม` (short name `ส้มดี`)

### 1.2 ที่มาและปัญหา

เกษตรกรผู้ปลูกส้มต้องวินิจฉัยโรคจากอาการบนใบและผลด้วยสายตา ซึ่งอาศัยประสบการณ์และ
มักล่าช้ากว่าการระบาด การส่งภาพไปประมวลผลบนเซิร์ฟเวอร์ (Cloud AI) ต้องพึ่งอินเทอร์เน็ตที่มี
แบนด์วิดท์เพียงพอ มีต้นทุนเซิร์ฟเวอร์ประมวลผลภาพ และต้องส่งภาพออกจากเครื่องผู้ใช้

### 1.3 แนวคิดการแก้ปัญหา: Edge AI บนเบราว์เซอร์มือถือ

ระบบนำโมเดลจำแนกภาพ (Image Classification) ที่ฝึกด้วย Edge Impulse มาส่งออกเป็น
**WebAssembly (Browser SIMD, unoptimized float32)** แล้ว **รันบนเบราว์เซอร์ของมือถือโดยตรง**
(ไฟล์ `public/model/edge-impulse-standalone.js` ขนาด 289,767 ไบต์ และ
`public/model/edge-impulse-standalone.wasm` ขนาด 9,867,994 ไบต์ ≈ 9.9 MB หรือ 9.4 MiB)
ภาพจากกล้องไม่ถูกส่งไปเซิร์ฟเวอร์ เซิร์ฟเวอร์ทำหน้าที่เพียงให้ข้อมูลอาการ/วิธีรักษา
บันทึกประวัติ และจัดการผู้ใช้ ไฟล์โมเดลถูกแคชด้วย `Cache-Control: public, max-age=31536000, immutable`
(`next.config.ts`) จึงดาวน์โหลดครั้งเดียวต่อเครื่อง

### 1.4 วัตถุประสงค์

1. พัฒนาเว็บแอปพลิเคชันแบบ Mobile-First PWA ที่จำแนกภาพใบและผลส้มได้ **11 คลาส** บนเบราว์เซอร์มือถือ
2. แสดงลักษณะอาการและวิธีรักษาจากฐานข้อมูลความรู้ (PostgreSQL) เป็น **2 ภาษา (ไทย/อังกฤษ)**
3. ป้องกันการวินิจฉัยผิดเมื่อภาพไม่ใช่ใบ/ผลส้ม ด้วยตัวคัดกรองภาพก่อนวินิจฉัย (Pre-screening Gatekeeper)
   และเกณฑ์ความมั่นใจที่ผู้ดูแลปรับได้
4. รองรับผู้ใช้ **3 ระดับ** (Guest / User / Admin) พร้อมบันทึกประวัติ สถิติ และการจัดการระบบ

### 1.5 ขอบเขตของระบบ

| ด้าน | ขอบเขต (อ้างอิงจากโค้ด) |
|---|---|
| คลาสที่จำแนก | 11 คลาส: `Powdery_Mildew`, `Shot_Hole`, `blackspotted_orange`, `canker_leaf`, `canker_orange`, `citrus_yellow_leaf`, `fresh_orange`, `green_orange`, `healthy_leaf`, `rotten_orange`, `unknows` (สะกดตามโมเดล) |
| อินพุตโมเดล | ภาพ RGB ขนาด 96×96 พิกเซล (อ่านจาก `Module.get_properties()`) |
| แหล่งภาพ | กล้องสด (`getUserMedia`) และอัปโหลด/ถ่ายรูป (`<input type="file" accept="image/*">`) |
| ผู้ใช้ | Guest (ไม่ล็อกอิน), `USER` (สมาชิก/เกษตรกร), `ADMIN` (ผู้ดูแลระบบ) |
| ภาษา | ไทย (`th`, ค่าเริ่มต้น) และอังกฤษ (`en`) |
| แพลตฟอร์มเป้าหมาย | Android Chrome และ iOS Safari (Mobile-First, ความกว้างเนื้อหาสูงสุด `max-w-lg`) |
| PWA | Web App Manifest (`display: standalone`, `orientation: portrait`, ไอคอน 192/512 + maskable) และ `appleWebApp` สำหรับ iOS — **ยังไม่มี Service Worker** จึงติดตั้งลงหน้าจอหลักได้ แต่ยังไม่รองรับการใช้งานออฟไลน์ |
| เซิร์ฟเวอร์ | Next.js บน Windows Server ผ่าน PM2 พอร์ต `3344` (`ecosystem.config.js`) |

### 1.6 เทคโนโลยีที่ใช้ (Tech Stack) — เวอร์ชันจาก `package.json` / `node_modules`

| ประเภท | ไลบรารี | เวอร์ชันใน `package.json` | เวอร์ชันที่ติดตั้งจริง |
|---|---|---|---|
| Web framework | `next` (App Router) | `16.5.1` | 16.5.1 |
| UI library | `react`, `react-dom` | `19.3.1` | 19.3.1 |
| ภาษา | `typescript` | `^5` | 5.9.3 |
| CSS | `tailwindcss`, `@tailwindcss/turbopack` | `4.3.3` | 4.3.3 |
| ORM | `prisma` (CLI), `@prisma/client` | `^7.10.1` | 7.10.1 |
| DB driver | `pg`, `@prisma/adapter-pg` | `^8.23.1`, `^7.10.1` | 8.23.1, 7.10.1 |
| ฐานข้อมูล | PostgreSQL (schema `orange_leaf`) | – | – |
| JWT | `jose` | `^6.3.1` | 6.3.1 |
| Password hash | `bcryptjs` | `^3.0.3` | 3.0.3 |
| ไอคอน | `lucide-react` | `^1.89.0` | 1.89.0 |
| Lint | `eslint`, `eslint-config-next` | `^10`, `16.5.1` | 10.16.0 |
| รันสคริปต์ seed | `tsx` | `^4.23.15` | 4.23.15 |
| AI runtime | Edge Impulse WebAssembly (Browser SIMD, float32) | – | – |
| Process manager | PM2 (ติดตั้งแบบ global บนเซิร์ฟเวอร์) | – | – |

ความต้องการ Node.js จากฟิลด์ `engines`: Next.js `>=20.9.0`, Prisma 7 `^20.19 || ^22.12 || >=24.0`
จึงต้องใช้ Node.js **20.19 ขึ้นไป** (แนะนำ 22 LTS)

---

## 2. ทฤษฎีและเทคโนโลยีที่ใช้พัฒนา (บทที่ 2: เอกสารและงานวิจัยที่เกี่ยวข้อง)

### 2.1 Edge AI และ WebAssembly (Browser SIMD)

- **Edge AI** คือการประมวลผลโมเดลปัญญาประดิษฐ์บนอุปกรณ์ปลายทาง แทนการส่งข้อมูลไปเซิร์ฟเวอร์
  ข้อดีคือ ความหน่วงต่ำ ไม่ต้องอัปโหลดภาพ ลดภาระเซิร์ฟเวอร์ และคุ้มครองความเป็นส่วนตัว
- **WebAssembly (WASM)** เป็นรูปแบบไบนารีที่เบราว์เซอร์รันได้ใกล้เคียงความเร็ว native
  ส่วน **SIMD (Single Instruction, Multiple Data)** ประมวลผลข้อมูลหลายค่าในคำสั่งเดียว
  เหมาะกับการคำนวณเมทริกซ์ของโครงข่ายประสาทเทียม
- ในโปรเจกต์: Edge Impulse ส่งออกไฟล์ JavaScript glue (Emscripten/embind) + `.wasm`
  โหลดผ่าน `lib/edge-impulse.ts` เท่านั้น โดยตั้ง `window.Module` **ก่อน** แทรกสคริปต์
  และใช้ `locateFile: (p) => \`/model/${p}\`` เพื่อให้หา `.wasm` เจอจากทุกหน้า
  ตัวจำแนกเป็น Singleton (`getClassifier()`), `init()` เรียกซ้ำได้และลองใหม่ได้เมื่อโหลดล้มเหลว

### 2.2 Mobile-First Progressive Web App (PWA)

- PWA คือเว็บที่ติดตั้งลงหน้าจอหลักและแสดงผลแบบแอปได้ โปรเจกต์ใช้ `app/manifest.ts`
  (Next.js Metadata Route) + ไอคอนที่สร้างแบบไดนามิก (`app/icon.tsx`, `app/apple-icon.tsx`,
  `app/icons/[size]/route.tsx`) และ `appleWebApp: { capable: true }` ใน `app/layout.tsx`
- Mobile-First: ใช้ `min-h-[100dvh]` (dynamic viewport height ที่ไม่ถูกแถบเบราว์เซอร์บัง),
  `viewportFit: "cover"`, ปุ่มควบคุมอยู่บริเวณที่นิ้วโป้งเอื้อมถึงเหนือแถบเมนูล่าง (`BottomNav`)

### 2.3 Next.js App Router และ `cacheComponents`

- Next.js 16.5 App Router แยก Server Components (ดึงข้อมูลจาก DB) และ Client Components
  (กล้อง, WASM, UI โต้ตอบ) และมี Route Handlers (`app/api/**/route.ts`) เป็น REST API ในโปรเจกต์เดียวกัน
- เปิด `cacheComponents: true` และ `partialPrefetching: true` (`next.config.ts`):
  หน้าที่ซ่อนอยู่ถูกเก็บไว้ใน `<Activity>` และ effect ถูก cleanup เมื่อซ่อน
  ระบบจึงปิดกล้องและหยุด Auto scan เมื่อออกจากหน้า และโหลดค่าตั้งค่า AI ใหม่เมื่อกลับมา
- Route Handler ที่อ่าน DB เรียก `await connection()` ก่อน เพื่อไม่ให้ query ฐานข้อมูลตอน build

### 2.4 PostgreSQL + Prisma ORM และการแยก Schema (Schema Isolation)

- Prisma 7.10 ใช้ generator `prisma-client` (สร้างไคลเอนต์ไว้ที่ `lib/generated/prisma`)
  ร่วมกับ Driver Adapter `@prisma/adapter-pg`
- ฐานข้อมูล `orange_disease` **ใช้ร่วมกับแอปอื่น** ซึ่งมีตารางใน schema `public`
  (`farms`, `devices`, `device_assignments`, `device_credentials`, `_prisma_migrations`)
  ระบบนี้จึงเก็บตารางทั้งหมดไว้ใน schema **`orange_leaf`** ผ่าน `DATABASE_URL=...?schema=orange_leaf`
- ไดรเวอร์ `pg` ไม่อ่านพารามิเตอร์ `?schema=` เอง `lib/db-adapter.ts` จึงแยกค่า schema
  ออกจาก URL แล้วส่งให้ `PrismaPg(..., { schema })` โดยตรง

### 2.5 ปริภูมิสี HSV กับการคัดกรองภาพก่อนวินิจฉัย (Pre-screening Gatekeeper)

- ปริภูมิสี **HSV** (Hue สีสัน 0–360°, Saturation ความอิ่มตัว 0–1, Value ความสว่าง 0–1)
  แยก "ชนิดของสี" ออกจาก "ความสว่าง" จึงจำแนกโทนเขียวใบไม้/ส้มของผลได้ทนต่อแสงกว่า RGB
- เหตุผลที่ต้องมี: โมเดล Image Classification ถูกบังคับให้เลือกคลาสใดคลาสหนึ่งเสมอ
  แม้ภาพจะไม่ใช่ส้ม (บันทึกใน `CLAUDE.md`: ภาพใบหน้าคนถูกทายเป็น `canker_orange` 81.5%)
- `lib/image-gatekeeper.ts` จึงตรวจภาพ **ก่อน** ส่งเข้าโมเดล (ตรวจจับใบหน้าด้วย Shape Detection API
  `FaceDetector` ถ้าเบราว์เซอร์มี + สัดส่วนพิกเซลโทนสีใบ/ผลส้ม) ภาพที่ไม่ผ่านจะไม่ถูกส่งเข้า WASM เลย

### 2.6 การยืนยันตัวตนด้วย JWT ใน HttpOnly Cookie

- **JWT (JSON Web Token)** ลงนามแบบ HS256 ด้วยไลบรารี `jose` ใช้คีย์ `AUTH_SECRET` (≥ 32 ตัวอักษร)
  เก็บใน Cookie ชื่อ `somdee_session` แบบ `HttpOnly` (JavaScript อ่านไม่ได้ ลดความเสี่ยง XSS),
  `SameSite=lax`, อายุ 7 วัน
- `Secure` ตั้งตามโปรโตคอลที่เบราว์เซอร์ใช้จริง รวมถึงหลัง Reverse Proxy
  (`X-Forwarded-Proto`, `Forwarded`, `CF-Visitor`, `X-ARR-SSL`) — `lib/auth.ts` ฟังก์ชัน `isHttps()`
- รหัสผ่านเก็บเป็น bcrypt hash (cost 10); การล็อกอินชื่อผู้ใช้ที่ไม่มีอยู่จะเทียบกับ hash หลอก
  เพื่อให้เวลาตอบสนองใกล้เคียงกัน
- **โหลดผู้ใช้จากฐานข้อมูลใหม่ทุกคำขอ** (`getSessionUser`) จึงมีผลทันทีเมื่อถูกเปลี่ยนสิทธิ์หรือลบบัญชี
- RBAC ตรวจฝั่งเซิร์ฟเวอร์ทุกครั้งผ่าน `requireUser` / `requireAdmin`

### 2.7 การรองรับหลายภาษาฝั่งไคลเอนต์ (Client-side i18n)

- ข้อความ UI ทั้งหมดอยู่ใน `lib/i18n.ts` (พจนานุกรม `th` และ `en`; TypeScript บังคับให้มีคีย์ตรงกัน)
  ใช้ผ่าน `useI18n()` (`components/providers/LanguageProvider.tsx`)
- เลือกภาษาเก็บใน `localStorage` คีย์ `somdee.lang` (ค่าเริ่มต้น `th`) อ่านด้วย `useSyncExternalStore`
- API ส่งกลับเฉพาะรหัสข้อผิดพลาด เช่น `{ "error": "auth.invalid" }` ฝั่งไคลเอนต์แปลเป็นข้อความด้วย
  `tErr()` → คีย์ `err.<code>` ทำให้ API เป็นกลางทางภาษา
- เนื้อหาโรคเป็นสองภาษาในฐานข้อมูล (`nameEn`, `symptomsEn`, `treatmentEn` ฯลฯ) แสดงผลผ่าน
  `diseaseText(d, lang)` ซึ่ง fallback เป็นภาษาไทยเมื่อไม่มีข้อความอังกฤษ

---

## 3. การออกแบบและพัฒนาระบบเชิงลึก (บทที่ 3: วิธีดำเนินการวิจัย)

### 3.1 สถาปัตยกรรมระบบ (System Architecture)

<!-- diagram: arch-diagram -->
```mermaid
flowchart LR
  subgraph Phone["มือถือ: Android Chrome / iOS Safari"]
    CAM["กล้อง getUserMedia<br/>หรือ input type=file"]
    GATE["Pre-screening Gatekeeper<br/>lib/image-gatekeeper.ts<br/>FaceDetector + HSV"]
    WASM["Edge Impulse WASM<br/>lib/edge-impulse.ts<br/>96x96 RGB, float32 SIMD"]
    UI["Scanner UI + i18n TH/EN<br/>components/Scanner.tsx"]
    CAM --> GATE --> WASM --> UI
  end

  subgraph Server["Next.js 16.5 บน Windows Server (PM2, พอร์ต 3344)"]
    STATIC["ไฟล์โมเดล /model/*<br/>Cache-Control immutable 1 ปี"]
    API["Route Handlers app/api/*<br/>auth, diseases, scans, settings, admin"]
    AUTH["lib/auth.ts<br/>JWT HS256 cookie somdee_session<br/>requireUser / requireAdmin"]
    API --> AUTH
  end

  subgraph DB["PostgreSQL: ฐาน orange_disease"]
    OL[("schema orange_leaf<br/>User, Disease, ScanHistory, AppSettings")]
    PUB[("schema public<br/>ตารางของแอปอื่น - ห้ามแตะ")]
  end

  STATIC -- "ดาวน์โหลดครั้งแรก" --> WASM
  UI -- "GET /api/settings<br/>GET /api/diseases/:label" --> API
  UI -- "POST /api/scans (สมาชิก)" --> API
  API -- "Prisma 7 + adapter-pg" --> OL
  PROXY["Reverse Proxy HTTPS<br/>IIS ARR หรือ Cloudflare"] --> Server
  Phone -- "https://" --> PROXY
```

หลักการสำคัญ: **ภาพไม่ออกจากเครื่องผู้ใช้** สิ่งที่ส่งไปเซิร์ฟเวอร์เมื่อบันทึกผลมีเพียง
`diseaseLabel`, `confidence`, `topResults` (3 อันดับแรก) และ `note` (ไม่เกิน 500 ตัวอักษร)

### 3.2 ผังกระบวนการวินิจฉัยและคัดกรองภาพ (Inference & Gatekeeper Pipeline)

<!-- diagram: pipeline-diagram -->
```mermaid
flowchart TD
  A["ผู้ใช้เปิดกล้องสด หรืออัปโหลด/ถ่ายรูป"] --> B{"โหมดการสแกน"}
  B -- "Manual (ค่าเริ่มต้น)" --> C["กดปุ่ม สแกนภาพนี้"]
  B -- "Auto (เฉพาะกล้องสด)" --> C2["setTimeout 1200 ms<br/>หลังรอบก่อนหน้าเสร็จ"]
  C --> D
  C2 --> D["Center-Crop เป็นสี่เหลี่ยมจัตุรัส<br/>ด้านละ min(width, height)"]
  D --> E{"เบราว์เซอร์มี window.FaceDetector ?"}
  E -- "มี" --> F{"ตรวจพบใบหน้า?<br/>(ภาพ 320x320)"}
  F -- "พบ" --> R1["คำเตือน gate.person<br/>ตรวจพบบุคคลในกรอบ"]
  F -- "ไม่พบ / detector error" --> G
  E -- "ไม่มี" --> G{"AppSettings.colorGatekeeperEnabled<br/>และไม่ได้ติ๊กข้ามตัวกรองสี?"}
  G -- "ใช่" --> H["ย่อเป็น 96x96 แปลง RGB เป็น HSV ทีละพิกเซล<br/>เขียวใบ: H 60-165°, S ≥ 18%, V ≥ 15%<br/>ส้ม/เหลือง: H 18-58°, S ≥ 60%, V ≥ 45%"]
  H --> I{"สัดส่วนพิกเซลเขียว+ส้ม ≥ 12% ?"}
  I -- "ไม่" --> R2["คำเตือน gate.noCitrus<br/>ไม่พบใบส้มหรือผลส้มในกรอบ"]
  I -- "ใช่" --> J
  G -- "ไม่ (ปิดตัวกรองสี)" --> J["ย่อภาพเป็น 96x96 RGB<br/>Float32Array ค่า r*65536 + g*256 + b (0xRRGGBB)"]
  J --> K["_malloc → เขียน HEAPU8 (อ่านหลัง malloc)<br/>run_classifier(ptr, length, false)"]
  K --> L["อ่านผลทุกคลาส แล้ว delete() ทีละรายการ<br/>delete() vector และ ret, _free(ptr)"]
  L --> M{"isUncertain(results, AppSettings)<br/>top = unknows<br/>หรือ top-1 < minConfidence (0.85)<br/>หรือ unknows ≥ maxUnknownScore (0.05)"}
  M -- "จริง" --> R2
  M -- "เท็จ" --> N["แสดงชื่อโรค แถบ Top-3 ความรุนแรง<br/>ลักษณะอาการ วิธีรักษา (GET /api/diseases/:label)"]
  N --> O{"ล็อกอินแล้ว?"}
  O -- "ใช่" --> P["บันทึกผล POST /api/scans"]
  O -- "ไม่ (Guest)" --> Q["การ์ดชวนเข้าสู่ระบบ"]
  R1 --> S["แสดงเฉพาะการ์ดคำเตือน<br/>ไม่แสดงชื่อโรค/วิธีรักษา/ฟอร์มบันทึก<br/>Auto: เตือนแบบนุ่มนวลและสแกนต่อ"]
  R2 --> S
```

รายละเอียดพารามิเตอร์ (จากโค้ด):

| พารามิเตอร์ | ค่า | ตำแหน่ง |
|---|---|---|
| ขนาดภาพตรวจสี | 96×96 (`COLOR_SAMPLE_SIZE`) | `lib/image-gatekeeper.ts` |
| ขนาดภาพตรวจใบหน้า | 320×320 (`FACE_SAMPLE_SIZE`), `fastMode: true`, `maxDetectedFaces: 1` | `lib/image-gatekeeper.ts` |
| โทนเขียวใบ (`LEAF_GREEN`) | H 60–165°, S ≥ 0.18, V ≥ 0.15 | `lib/image-gatekeeper.ts` |
| โทนส้ม/เหลือง (`CITRUS_ORANGE`) | H 18–58°, S ≥ 0.60, V ≥ 0.45 | `lib/image-gatekeeper.ts` |
| สัดส่วนขั้นต่ำ (`MIN_CITRUS_RATIO`) | 0.12 (12%) | `lib/image-gatekeeper.ts` |
| อินพุตโมเดล | `image_input_width × image_input_height` จาก `get_properties()` (96×96) | `lib/edge-impulse.ts` |
| เกณฑ์ความมั่นใจ (ค่าเริ่มต้น) | `minConfidence` 0.85, `maxUnknownScore` 0.05 | `lib/ai-settings.ts` (`DEFAULT_AI_SETTINGS`) |
| ช่วงที่ Admin ปรับได้ | `minConfidence` 0.50–0.95, `maxUnknownScore` 0.01–0.30 | `lib/ai-settings.ts` (`SETTINGS_RANGE`) |
| ระยะห่าง Auto scan | 1200 ms (`AUTO_SCAN_DELAY_MS`) | `components/Scanner.tsx` |

### 3.3 การออกแบบฐานข้อมูล (Database Design)

#### 3.3.1 ER Diagram

<!-- diagram: er-diagram -->
```mermaid
erDiagram
  User ||--o{ ScanHistory : "บันทึก (onDelete Cascade)"
  Disease ||--o{ ScanHistory : "ผลวินิจฉัย (onDelete Restrict, onUpdate Cascade)"
  User |o--o{ AppSettings : "แก้ไขล่าสุด (onDelete SetNull)"

  User {
    String id PK "cuid()"
    String username UK
    String passwordHash
    String fullName
    String farmName "nullable"
    Role role "default USER"
    DateTime createdAt
    DateTime updatedAt
  }
  Disease {
    Int id PK "autoincrement"
    String label UK "ตรงกับคลาสของโมเดล"
    String nameTh
    String nameEn
    String category "DISEASE / HEALTHY / UNKNOWN"
    String categoryEn
    String severity
    String severityEn
    String symptoms
    String symptomsEn
    String treatment
    String treatmentEn
    DateTime updatedAt
  }
  ScanHistory {
    String id PK "cuid()"
    String diseaseLabel FK
    String userId FK "nullable"
    Float confidence
    Json topResults
    String note "nullable"
    DateTime createdAt
  }
  AppSettings {
    Int id PK "default 1 (แถวเดียว)"
    Float minConfidence "default 0.85"
    Float maxUnknownScore "default 0.05"
    Boolean colorGatekeeperEnabled "default true"
    DateTime updatedAt
    String updatedById FK "nullable"
  }
```

#### 3.3.2 Data Dictionary (schema `orange_leaf`, จาก `prisma/schema.prisma`)

**Enum `Role`**: `USER`, `ADMIN`

**ตาราง `User`** — สมาชิก (เกษตรกร / ผู้ดูแลระบบ)

| คอลัมน์ | ชนิด | ข้อกำหนด | คำอธิบาย |
|---|---|---|---|
| `id` | String | PK, `@default(cuid())` | รหัสผู้ใช้ |
| `username` | String | `@unique` | ชื่อผู้ใช้ (a–z, A–Z, 0–9, `_ . -` ยาว 3–32 ตัว: `lib/validation.ts`) |
| `passwordHash` | String | | bcrypt hash (รหัสผ่าน 6–72 ตัวอักษร) |
| `fullName` | String | | ชื่อ-นามสกุล (ไม่เกิน 100 ตัว) |
| `farmName` | String? | nullable | ชื่อสวน (ไม่เกิน 100 ตัว) |
| `role` | Role | `@default(USER)` | สิทธิ์ผู้ใช้ |
| `createdAt` | DateTime | `@default(now())` | วันที่สมัคร |
| `updatedAt` | DateTime | `@updatedAt` | วันที่แก้ไขล่าสุด |

**ตาราง `Disease`** — ฐานความรู้โรคและสถานะส้ม 11 คลาส

| คอลัมน์ | ชนิด | ข้อกำหนด | คำอธิบาย |
|---|---|---|---|
| `id` | Int | PK, `@default(autoincrement())` | รหัส |
| `label` | String | `@unique` | ชื่อคลาสของโมเดล (ต้องตรงทุกตัวอักษร) |
| `nameTh` / `nameEn` | String | `nameEn @default("")` | ชื่อโรค ไทย/อังกฤษ |
| `category` / `categoryEn` | String | `categoryEn @default("")` | หมวด `DISEASE` / `HEALTHY` / `UNKNOWN` |
| `severity` / `severityEn` | String | `severityEn @default("")` | ระดับความรุนแรง (สีของป้ายอิงค่าภาษาไทย) |
| `symptoms` / `symptomsEn` | String | `symptomsEn @default("")` | ลักษณะอาการ |
| `treatment` / `treatmentEn` | String | `treatmentEn @default("")` | วิธีรักษา/ป้องกัน |
| `updatedAt` | DateTime | `@updatedAt` | วันที่แก้ไขล่าสุด |

**ตาราง `ScanHistory`** — ประวัติการสแกน

| คอลัมน์ | ชนิด | ข้อกำหนด | คำอธิบาย |
|---|---|---|---|
| `id` | String | PK, `@default(cuid())` | รหัสการสแกน |
| `diseaseLabel` | String | FK → `Disease.label` (`onUpdate: Cascade`, `onDelete: Restrict`) | ผลวินิจฉัยอันดับ 1 |
| `userId` | String? | FK → `User.id` (`onDelete: Cascade`) | เจ้าของ (ลบผู้ใช้ = ลบประวัติ) |
| `confidence` | Float | 0–1 (ตรวจใน API) | ความมั่นใจอันดับ 1 |
| `topResults` | Json | | ผล 3 อันดับแรก `[{ label, value }]` |
| `note` | String? | ไม่เกิน 500 ตัว (ตรวจใน API) | หมายเหตุของผู้ใช้ |
| `createdAt` | DateTime | `@default(now())` | เวลาที่บันทึก |

ดัชนี: `@@index([diseaseLabel])`, `@@index([createdAt])`, `@@index([userId, createdAt])`

**ตาราง `AppSettings`** — ตั้งค่าเกณฑ์ AI ระดับระบบ (แถวเดียว `id = 1`)

| คอลัมน์ | ชนิด | ข้อกำหนด | คำอธิบาย |
|---|---|---|---|
| `id` | Int | PK, `@default(1)` | มีแถวเดียว |
| `minConfidence` | Float | `@default(0.85)`, API รับ 0.50–0.95 | เกณฑ์ความมั่นใจขั้นต่ำ (Confidence Threshold) |
| `maxUnknownScore` | Float | `@default(0.05)`, API รับ 0.01–0.30 | เพดานคะแนนคลาส `unknows` |
| `colorGatekeeperEnabled` | Boolean | `@default(true)` | เปิด/ปิดตัวคัดกรองโทนสี |
| `updatedAt` | DateTime | `@updatedAt` | เวลาแก้ไขล่าสุด |
| `updatedById` | String? | FK → `User.id` (`onDelete: SetNull`) | Admin ที่แก้ไขล่าสุด |

#### 3.3.3 เหตุผลการแยก Schema `orange_leaf` ออกจาก `public`

1. ฐาน `orange_disease` บนเครื่องเซิร์ฟเวอร์มีตารางของแอปอื่นอยู่ใน `public` แล้ว
   หากใช้ `public` ร่วมกัน คำสั่ง `prisma db push` จะเห็นตารางของแอปอื่นเป็น "ส่วนเกิน"
   และเสนอให้ลบ (ถ้าใช้ `--accept-data-loss` จะลบจริง)
2. แยกสิทธิ์และการสำรองข้อมูลได้ง่าย (`pg_dump -n orange_leaf`)
3. ชื่อตารางไม่ชนกันระหว่างสองระบบ และเปลี่ยนแปลง schema ได้อิสระ

### 3.4 รายชื่อคลาสทั้ง 11 คลาส (จาก `prisma/seed.ts`)

| ลำดับ | `label` (คลาสของโมเดล) | ชื่อไทย | ชื่ออังกฤษ | หมวดหมู่ | ความรุนแรง (TH / EN) |
|---|---|---|---|---|---|
| 1 | `Powdery_Mildew` | โรคราแป้ง | Powdery Mildew | DISEASE | เฝ้าระวัง / Watch |
| 2 | `Shot_Hole` | โรคใบจุดรู | Shot Hole Leaf Spot | DISEASE | เฝ้าระวัง / Watch |
| 3 | `blackspotted_orange` | โรคจุดดำบนผลส้ม | Citrus Black Spot (Fruit) | DISEASE | รุนแรง / Severe |
| 4 | `canker_leaf` | โรคแคงเกอร์บนใบส้ม | Citrus Canker (Leaf) | DISEASE | รุนแรง / Severe |
| 5 | `canker_orange` | โรคแคงเกอร์บนผลส้ม | Citrus Canker (Fruit) | DISEASE | รุนแรง / Severe |
| 6 | `citrus_yellow_leaf` | โรคใบเหลืองส้ม / โรคกรีนนิ่ง | Citrus Greening (HLB) / Yellow Leaf | DISEASE | รุนแรง / Severe |
| 7 | `fresh_orange` | ผลส้มสดสมบูรณ์ | Fresh Healthy Orange | HEALTHY | ปกติ / Normal |
| 8 | `green_orange` | ผลส้มเขียว / ผลอ่อน | Green / Immature Orange | HEALTHY | ปกติ / Normal |
| 9 | `healthy_leaf` | ใบส้มปกติสมบูรณ์ | Healthy Citrus Leaf | HEALTHY | ปกติ / Normal |
| 10 | `rotten_orange` | ผลส้มเน่าเสีย | Rotten Orange | DISEASE | รุนแรง / Severe |
| 11 | `unknows` | ไม่สามารถระบุได้ / ไม่ใช่ใบหรือผลส้ม | Unidentifiable / Not a citrus leaf or fruit | UNKNOWN | - / - |

หมายเหตุ: `categoryEn` = `Disease / Disorder`, `Healthy`, `Unknown`; หน้าคลังความรู้ `/diseases`
แสดง 10 คลาส (ไม่รวม `unknows`); ชื่อ `unknows` สะกดผิดตามที่คอมไพล์ไว้ในโมเดลและต้องตรงกับ `Disease.label`

### 3.5 ตารางสิทธิ์ผู้ใช้งาน 3 ระดับ (RBAC Matrix)

| ความสามารถ | Guest (ไม่ล็อกอิน) | User (`USER`) | Admin (`ADMIN`) |
|---|:-:|:-:|:-:|
| สแกนด้วยกล้อง/อัปโหลดรูป และดูผลวินิจฉัย อาการ วิธีรักษา | ✅ | ✅ | ✅ |
| ดูคลังความรู้โรค `/diseases` | ✅ | ✅ | ✅ |
| สลับภาษา TH/EN | ✅ | ✅ | ✅ |
| สมัครสมาชิก (`POST /api/auth/register` สร้างเป็น `USER` เสมอ) | ✅ | – | – |
| บันทึกผลการสแกน (`POST /api/scans`) | ❌ (แสดงการ์ดชวนล็อกอิน) | ✅ | ✅ |
| ดูประวัติและสถิติของตนเอง `/history` | ❌ | ✅ | ✅ |
| ลบประวัติการสแกนของตนเอง | ❌ | ✅ | ✅ |
| ลบประวัติการสแกนของผู้อื่น | ❌ | ❌ | ✅ (ผ่าน API `DELETE /api/scans/[id]`; ยังไม่มีปุ่มในหน้า Admin) |
| `/admin` แท็บวิเคราะห์ข้อมูล (ทุกการสแกน, กรอง, Export CSV) | ❌ | ❌ | ✅ |
| `/admin` แท็บผู้ใช้งาน (เพิ่ม/แก้ไข/รีเซ็ตรหัสผ่าน/ลบ) | ❌ | ❌ | ✅ (ลบหรือลดสิทธิ์ตนเองไม่ได้) |
| `/admin` แท็บตั้งค่า AI (เกณฑ์ความมั่นใจ, unknows, ตัวกรองสี) | ❌ | ❌ | ✅ |

ทุกสิทธิ์ตรวจซ้ำฝั่งเซิร์ฟเวอร์ (`requireUser` / `requireAdmin` ใน `lib/auth.ts`) ไม่พึ่งการซ่อนเมนูฝั่งหน้าจอ

### 3.6 ตารางสรุป API Endpoints

| Route | Method | สิทธิ์ | หน้าที่ |
|---|---|---|---|
| `/api/auth/login` | POST | สาธารณะ | ล็อกอินด้วย username/password ตั้ง cookie `somdee_session` |
| `/api/auth/register` | POST | สาธารณะ | สมัครสมาชิก (สิทธิ์ `USER` เสมอ) |
| `/api/auth/logout` | POST | สาธารณะ | ลบ cookie เซสชัน |
| `/api/auth/me` | GET | สาธารณะ | คืนผู้ใช้ปัจจุบัน (หรือ `null`) และสถานะ `demoLogin` |
| `/api/auth/demo` | POST | สาธารณะ เมื่อ `DEMO_LOGIN="1"` | ล็อกอินคลิกเดียว เฉพาะบัญชี `farmer1` / `admin` |
| `/api/diseases` | GET | สาธารณะ | รายการโรคทั้งหมด (`?excludeUnknown=1` ไม่รวม `unknows`) |
| `/api/diseases/[label]` | GET | สาธารณะ | ข้อมูลโรคตาม label |
| `/api/settings` | GET | สาธารณะ | ค่าเกณฑ์ AI ปัจจุบัน (ค่าเริ่มต้น 0.85 / 0.05 / true ถ้ายังไม่มีแถว) |
| `/api/scans` | GET | User, Admin | ประวัติของตนเอง + สถิติ (`?label=`, `?limit=` ค่าเริ่มต้น 100 สูงสุด 500) |
| `/api/scans` | POST | User, Admin | บันทึกผล `{ diseaseLabel, confidence, topResults, note? }` |
| `/api/scans/[id]` | DELETE | User (ของตน), Admin (ทุกรายการ) | ลบประวัติการสแกน |
| `/api/admin/scans` | GET | Admin | การสแกนทั้งหมด กรอง `?userId=&label=&limit=` (ค่าเริ่มต้น 200 สูงสุด 1000); `?format=csv` ดาวน์โหลด CSV (UTF-8 BOM, สูงสุด 50,000 แถว) |
| `/api/admin/users` | GET, POST | Admin | รายชื่อผู้ใช้ / เพิ่มผู้ใช้ |
| `/api/admin/users/[id]` | PATCH, DELETE | Admin | แก้ไข/รีเซ็ตรหัสผ่าน/เปลี่ยนสิทธิ์ / ลบผู้ใช้ (ห้ามลบหรือลดสิทธิ์ตนเอง) |
| `/api/admin/settings` | GET, PATCH | Admin | อ่านค่า (พร้อมผู้แก้ไขล่าสุด) / บันทึกค่าเกณฑ์ AI |

รูปแบบข้อผิดพลาด: `{ "error": "<code>" }` เช่น `unauthorized` (401), `forbidden` (403),
`badRequest`, `settings.minConfidence`, `user.taken` (400/409), `db.notReady`, `db.unreachable` (503)

### 3.7 กลไกการรองรับมือถือ Android และ iOS

| เทคนิค | รายละเอียดในโค้ด (`components/Scanner.tsx` เว้นแต่ระบุ) | เหตุผล |
|---|---|---|
| เลือกกล้องหลังแบบยืดหยุ่น | `getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })` ใช้ `ideal` ไม่ใช้ `exact` | เครื่องที่มีกล้องเดียว (เช่น แล็ปท็อป) ยังเปิดได้ ไม่เกิด `OverconstrainedError` |
| สลับกล้อง | แสดงปุ่มเมื่อ `enumerateDevices()` (เรียกหลังได้สิทธิ์) พบ `videoinput` ≥ 2 ตัว; จอสัมผัส `(pointer: coarse)` สลับ `facingMode` environment ↔ user; คอมพิวเตอร์วน `deviceId: { exact }` | รองรับทั้งมือถือและเว็บแคมหลายตัว |
| ปิดกล้องเก่าก่อนเปิดใหม่ | `openStream` เรียก `track.stop()` ทุก track ก่อนขอ stream ใหม่ | มือถือหลายรุ่นเปิดกล้องพร้อมกัน 2 ตัวไม่ได้ |
| ภาพกล้องหน้า | กลับซ้าย-ขวาเฉพาะภาพพรีวิว (`-scale-x-100`) ตัวจำแนกได้ภาพจริง | ผู้ใช้เห็นเหมือนส่องกระจก |
| ไม่ให้ iOS เปิดวิดีโอเต็มจอ | `<video autoPlay playsInline muted>` ครบทั้งสามค่า | iOS Safari บังคับ fullscreen ถ้าขาด `playsInline` |
| โหมด Manual / Auto | Manual (ค่าเริ่มต้น) กดสแกนทีละครั้ง; Auto ใช้ `setTimeout` ต่อกัน 1200 ms หลัง `classify()` เสร็จ ไม่ใช้ `requestAnimationFrame` / `setInterval`; หยุดเมื่อปิดกล้อง กลับ Manual กำลังบันทึก หรือออกจากหน้า | โมเดล float32 ถ้ารันวนแบบ real-time ทำให้มือถือร้อนและแบตหมดเร็ว |
| คืนหน่วยความจำ WASM | ทุก `classify()` เรียก `_free(ptr)`, `delete()` ผลแต่ละคลาส vector และ `ret`; อ่าน `HEAPU8` หลัง `_malloc` (`lib/edge-impulse.ts`) | iOS Safari มีเพดานหน่วยความจำต่ำ หากรั่วจะทำให้แท็บถูกปิด |
| กันการเรียกซ้อน | ตัวจำแนกมี flag `busy` คืน `model.busy` หากเรียกซ้อน | ป้องกัน race condition |
| ความสูงหน้าจอ | `min-h-[100dvh]` (`app/layout.tsx`) ไม่ใช้ `100vh` | แถบที่อยู่ของเบราว์เซอร์มือถือไม่บังปุ่ม |
| ทางเลือกเมื่อเปิดกล้องไม่ได้ | `<input type="file" accept="image/*">` เสมอ | กล้องสดต้องใช้ HTTPS หรือ localhost |
| ปิดกล้องเมื่อออกจากหน้า | หยุด stream ใน effect cleanup (รองรับ `<Activity>` ของ `cacheComponents`) | ไม่ให้กล้องค้างทำงานเบื้องหลัง |

---

## 4. ข้อมูลโมเดล AI และผลการทดสอบระบบ (บทที่ 4: ผลการดำเนินงาน)

### 4.1 เปรียบเทียบประสิทธิภาพโมเดลบน Validation Set (จาก Edge Impulse Studio)

> แหล่งข้อมูล: ผลการทดสอบใน Edge Impulse Studio ที่ผู้วิจัยบันทึกไว้ (ไม่ได้อยู่ในซอร์สโค้ด)
> โมเดลที่ส่งออกใช้งานจริงในโปรเจกต์คือ **WebAssembly Browser SIMD, unoptimized (float32)**

| ตัวชี้วัด | Unoptimized (float32) — **รุ่นที่เลือกใช้งานจริง** | Quantized (int8) — รุ่นที่ไม่เลือก |
|---|:-:|:-:|
| Accuracy | **99.5%** | 76.6% |
| Loss | **0.02** | 1.25 |
| ROC AUC | **1.00** | 0.99 |
| Weighted Avg Precision | **1.00** | 0.85 |
| Weighted Avg Recall | **1.00** | 0.77 |
| Weighted Avg F1 Score | **1.00** | 0.74 |

ความถูกต้องรายคลาสที่แตกต่างกัน:

| คลาส | float32 | int8 |
|---|:-:|:-:|
| `blackspotted_orange` | 98.4% | **3.3%** (ทายผิดเป็น `fresh_orange` 86.9%) |
| `canker_orange` | 97.6% | – |
| `fresh_orange` | 98.1% | – |
| `Powdery_Mildew` | 100% | 50.0% |
| `citrus_yellow_leaf` | 100% | 62.8% |
| `rotten_orange` | 100% | 66.0% |
| `healthy_leaf` | 100% | 78.5% |
| คลาสอื่น ๆ | 100% | (ไม่ได้ระบุ) |

**เหตุผลที่เลือก float32 + WebAssembly SIMD + โหมดสแกนแบบไม่วน real-time**

1. **ความถูกต้องเป็นปัจจัยหลักของงานวินิจฉัยโรค**: int8 ลด Accuracy จาก 99.5% เหลือ 76.6%
   และในคลาส `blackspotted_orange` (โรคจุดดำ ระดับรุนแรง) เหลือ 3.3% โดยทายเป็นผลส้มสด 86.9%
   ซึ่งเป็นความผิดพลาดชนิด False Negative ที่อันตรายที่สุด (ผลเป็นโรคแต่บอกว่าปกติ)
   การสูญเสียความละเอียดจาก Quantization ทำให้ลวดลายจุดเล็ก ๆ บนผิวผลหายไป
2. **ข้อได้เปรียบหลักของ int8 (ขนาดเล็ก/เร็ว) สำคัญน้อยลงบนสมาร์ตโฟน**: มือถือปัจจุบันมี CPU 64-bit
   ที่รองรับ SIMD และเบราว์เซอร์หลักรองรับ WebAssembly SIMD ทำให้ float32 คำนวณได้เร็วพอ
   ไฟล์ `.wasm` ≈ 9.9 MB ดาวน์โหลดครั้งเดียวแล้วถูกแคชแบบ `immutable` 1 ปี
3. **ลดภาระความร้อน/แบตเตอรี่ด้วยการออกแบบการใช้งาน แทนการลดความแม่นยำ**:
   ระบบไม่รัน inference ทุกเฟรม (ห้าม `requestAnimationFrame` / `setInterval`)
   ใช้โหมด Manual เป็นค่าเริ่มต้น และโหมด Auto เว้นระยะ 1,200 ms หลังผลรอบก่อนหน้า
   พร้อมคืนหน่วยความจำ WASM ทุกครั้ง จึงรองรับโมเดล float32 บนมือถือได้โดยไม่ร้อนเกินไป

### 4.2 สรุปผลการทดสอบการทำงานของระบบ (จากการทดสอบระหว่างพัฒนา)

> การทดสอบทั้งหมดด้านล่างทำบนเครื่องพัฒนา (Windows, เบราว์เซอร์ Chromium ในแอปพัฒนา)
> ด้วยภาพสังเคราะห์และกล้องจำลอง (`canvas.captureStream()`) **ยังไม่ได้ทดสอบบนมือถือจริง**
> ผู้วิจัยควรทดสอบซ้ำบนมือถือจริงก่อนสรุปในรายงาน

#### 4.2.1 Pre-screening Gatekeeper (ภาพสังเคราะห์ อัปโหลดผ่านหน้าสแกน)

ช่วงสีส้ม/เหลืองเดิม `S ≥ 42%, V ≥ 25%` ทำให้ภาพหน้าคนผมสีน้ำตาลผ่านด่านสี (สัดส่วน 23%)
และโมเดลทายเป็น `canker_orange` 91.6% (ผ่านเกณฑ์ 85% ด้วย) จึงปรับเป็น **`S ≥ 60%, V ≥ 45%`**

| ภาพทดสอบ | สัดส่วนสี (ค่าเดิม → ค่าใหม่) | ผลหลังปรับ |
|---|---|---|
| ใบหน้าคน ผมสีน้ำตาล | 23.2% → 0% | ถูกปฏิเสธก่อนรันโมเดล |
| ผิวคล้ำ | 100% → 0% | ถูกปฏิเสธก่อนรันโมเดล |
| ผนังห้อง | – | ถูกปฏิเสธก่อนรันโมเดล |
| ใบส้มเขียว / ใบราแป้ง (ฝ้าขาว) / ใบเหลือง | ใบเหลือง 36.9% → 36.4% | ผ่าน และวินิจฉัยได้ |
| ผลส้มสว่าง / ด้านเงา / ส้มเขียวหวานสีอ่อน | ≈ 38% → ≈ 38% | ผ่าน และวินิจฉัยได้ |
| ใบส้มภาพขาวดำ | – | ถูกปฏิเสธ (ผ่านได้เมื่อติ๊ก "ข้ามตัวกรองสี") |
| โต๊ะไม้สีส้มน้ำตาล | 100% → 100% | **ยังผ่านด่านสี** ต้องพึ่ง `isUncertain` |

โหมด Auto: ส่องใบ → ผนัง → ใบ การ์ดผลวินิจฉัยเดิมถูกล้างและแสดงคำเตือนแบบนุ่มนวล
แล้วกลับมาวินิจฉัยเมื่อพบใบอีกครั้ง

#### 4.2.2 API Security & Validation

| กรณีทดสอบ | ผลที่ได้ |
|---|---|
| Guest เรียก `PATCH/GET /api/admin/settings` | 401 `unauthorized` |
| User (`farmer1`) เรียก API ของ Admin | 403 `forbidden` |
| Admin ส่ง `minConfidence: 0.49` หรือส่งเป็นข้อความ | 400 `settings.minConfidence` |
| Admin ส่ง `maxUnknownScore: 0.31` | 400 `settings.maxUnknownScore` |
| Admin ส่ง `colorGatekeeperEnabled: "yes"` | 400 `settings.colorGatekeeper` |
| Admin ส่ง body ว่าง | 400 `badRequest` |
| Admin ส่งค่าขอบ 0.95 / 0.30 | 200 บันทึกพร้อม `updatedBy`, `/api/settings` เห็นค่าใหม่ทันที |
| Cookie หลัง Reverse Proxy (จำลอง header บนพอร์ต 3344) | HTTP ธรรมดา → ไม่มี `Secure`; `X-Forwarded-Proto: https`, `Forwarded: proto=https`, `CF-Visitor`, `X-ARR-SSL` → มี `Secure`; logout ลบ cookie ด้วยค่า `Secure` เดียวกัน |

#### 4.2.3 ความเร็วในการประมวลผลบนเบราว์เซอร์

- หน้าผลวินิจฉัยแสดงเวลา `timingMs` ซึ่งวัดตั้งแต่เตรียมภาพจนได้ผล (`performance.now()` ใน `classify()`)
- บนเครื่องพัฒนา (เดสก์ท็อป) ภาพทดสอบ 96×96 แสดงเวลาประมาณ **1 ms** ต่อภาพ
  (ไม่รวมการตรวจสีและการตรวจใบหน้า และไม่รวมการโหลดโมเดลครั้งแรก)
- **ยังไม่มีค่าที่วัดบนมือถือจริง** แนะนำให้ผู้วิจัยบันทึกค่า `ms` จากหน้าจอผลวินิจฉัยบนมือถือ
  อย่างน้อย 2 รุ่น (Android และ iPhone) รุ่นละ 10 ครั้ง แล้วรายงานค่าเฉลี่ยและส่วนเบี่ยงเบนมาตรฐาน
  พร้อมเวลาโหลดโมเดลครั้งแรก

#### 4.2.4 ระบบตั้งค่าเกณฑ์ AI โดย Admin

- Preset 3 ระดับ (`AI_PRESETS` ใน `lib/ai-settings.ts`):
  **ยืดหยุ่น** 70% / unknows 15%, **มาตรฐาน** 85% / 5% (ค่าเริ่มต้น), **เข้มงวด** 90% / 3%
- ผลทดสอบ: กด Preset เข้มงวดแล้วบันทึก หน้าสแกนแสดง "เกณฑ์ ≥ 90%" ทันทีเมื่อสลับจาก `/admin`;
  เปลี่ยนค่าแล้วกลับมาโฟกัสแท็บ (`visibilitychange`) ป้ายเปลี่ยนเป็น "เกณฑ์ ≥ 70% · ปิดตัวกรองสี";
  เมื่อปิดตัวกรองสี ภาพผนังถูกส่งเข้าโมเดลแต่ยังถูก `isUncertain` ปฏิเสธ; ปุ่มคืนค่าเริ่มต้นทำงานถูกต้อง

#### 4.2.5 ระบบสองภาษา TH/EN

- สลับภาษาได้ทุกหน้า ข้อความแท็บ Admin, ป้ายเกณฑ์ และข้อความผิดพลาดจาก API แปลครบทั้งสองภาษา
- เนื้อหาโรคแสดงตามภาษาที่เลือกจากคอลัมน์ `*En` ในฐานข้อมูล

#### 4.2.6 สลับกล้องและโหมด Auto (กล้องจำลอง 2 ตัว)

- คอมพิวเตอร์: วน `deviceId` ระหว่างกล้องได้ และปิด track เดิมก่อนเปิดใหม่ทุกครั้ง
- จอสัมผัส (จำลอง viewport มือถือ): สลับ `facingMode` environment → user และกลับภาพกล้องหน้า
- โหมด Auto: วัดระยะห่างจริง 1,208–1,233 ms ไม่มีการเรียกซ้อน; หยุดเมื่อกลับ Manual, ปิดกล้อง
  และเปลี่ยนหน้า (track ถูก stop)

### 4.3 รายการภาพหน้าจอที่ควรจัดเตรียม (Screenshot Checklist)

ถ่ายจากมือถือจริงผ่าน `https://` (แนะนำทั้ง Android และ iPhone):

- [ ] หน้าสแกนก่อนเปิดกล้อง (ปุ่ม เปิดกล้องสด / ถ่าย-เลือกรูป, ป้าย "เกณฑ์ ≥ 85%")
- [ ] หน้าสแกนขณะเปิดกล้องหลัง พร้อมกรอบเล็งและปุ่มสลับกล้อง
- [ ] ปุ่มเลือกโหมด กดสแกน / สแกนอัตโนมัติ และสถานะ "กำลังสแกนอัตโนมัติ…"
- [ ] ผลวินิจฉัยโรค (ชื่อโรค, ป้ายหมวด/ความรุนแรง, แถบ Top-3, เวลา ms) ตัวอย่างโรคใบและโรคผลอย่างละ 1
- [ ] ส่วนลักษณะอาการและวิธีรักษา
- [ ] ฟอร์มบันทึกผลของสมาชิก และการ์ดชวนเข้าสู่ระบบของ Guest
- [ ] การ์ดคำเตือน "ตรวจพบบุคคลในกรอบ" (เบราว์เซอร์ที่มี FaceDetector) หรือ "ไม่พบใบส้มหรือผลส้มในกรอบ" เมื่อส่องหน้าคน/ผนัง
- [ ] หน้าเข้าสู่ระบบ/สมัครสมาชิก และปุ่มบัญชีทดลอง
- [ ] หน้าประวัติ `/history` (สถิติ + รายการ) ของสมาชิก
- [ ] หน้าคลังความรู้ `/diseases`
- [ ] หน้า Admin แท็บวิเคราะห์ข้อมูล (กราฟสัดส่วนผล, ตัวกรอง, ปุ่ม Export CSV) และไฟล์ CSV ที่เปิดใน Excel
- [ ] หน้า Admin แท็บผู้ใช้งาน (รายการผู้ใช้, ฟอร์มเพิ่ม/แก้ไข)
- [ ] หน้า Admin แท็บตั้งค่า AI (Preset, Slider, สวิตช์ Color Gatekeeper)
- [ ] ตัวอย่างหน้าเดียวกันในโหมดภาษาอังกฤษ (EN)
- [ ] การติดตั้งเป็นแอปบนหน้าจอหลัก (Add to Home Screen) ทั้ง Android และ iOS
- [ ] ภาพจาก Edge Impulse Studio: Confusion Matrix ของ float32 และ int8, กราฟ Feature explorer

---

## 5. จุดเด่น ข้อจำกัด และข้อเสนอแนะ (บทที่ 5: สรุปผลและข้อเสนอแนะ)

### 5.1 จุดเด่นเชิงนวัตกรรม

1. **Edge AI บนเบราว์เซอร์**: รันโมเดลบนมือถือผ่าน WebAssembly SIMD ไม่ต้องติดตั้งแอปจาก Store
   ไม่ต้องอัปโหลดภาพ ลดภาระและต้นทุนเซิร์ฟเวอร์ และคุ้มครองความเป็นส่วนตัวของภาพ
2. **ตอบสนองเร็ว**: หลังโหลดโมเดลครั้งแรก การวินิจฉัยเกิดในเครื่องทันที เซิร์ฟเวอร์ให้เพียงข้อมูลข้อความ
3. **ป้องกันการวินิจฉัยผิดหลายชั้น**: ตรวจใบหน้า (ถ้ามี) → คัดกรองโทนสี HSV → เกณฑ์ความมั่นใจ
   และคะแนน `unknows` ภาพที่ไม่ผ่านแสดงเฉพาะคำเตือน ไม่แสดงวิธีรักษาที่ผิด
4. **Governance ปรับเกณฑ์หน้างานได้**: Admin ปรับ Confidence Threshold, เพดาน unknows
   และเปิด/ปิดตัวกรองสีได้จากหน้าเว็บ มีผลกับผู้ใช้ทุกคน บันทึกว่าใครแก้ไขล่าสุด
5. **Guest-First + RBAC**: ทุกคนใช้สแกนได้ทันทีโดยไม่ต้องสมัคร ส่วนการบันทึก/สถิติ/การจัดการ
   แยกตามสิทธิ์และตรวจฝั่งเซิร์ฟเวอร์ทุกคำขอ
6. **สองภาษาและข้อมูลโรคสองภาษา**: รองรับผู้ใช้ไทยและต่างชาติ API เป็นกลางทางภาษา
7. **ติดตั้งร่วมกับระบบเดิมได้อย่างปลอดภัย**: แยก schema `orange_leaf` ใช้ฐานข้อมูลร่วมกับแอปอื่นได้
   และรันบน PM2 พอร์ตแยก (3344)

### 5.2 ข้อจำกัดที่พบจริง (จาก `CLAUDE.md` หัวข้อ Known limitations และผลทดสอบ)

1. ภาษาเก็บใน `localStorage` หน้าเว็บจึงเรนเดอร์ภาษาไทยจากเซิร์ฟเวอร์ก่อน แล้วสลับเป็นภาษาที่เลือก
   หลัง hydration (หน้าจอกะพริบเล็กน้อย)
2. ยังไม่ได้ทดสอบบนมือถือจริง: กล้องสด การสลับกล้องหน้า/หลัง การกลับภาพกล้องหน้า
   ความร้อน/แบตเตอรี่ในโหมด Auto และการล็อกอินผ่าน HTTP ธรรมดาด้วย IP ในวง LAN
3. ค่า Color Gatekeeper ปรับจากภาพสังเคราะห์เท่านั้น: ผลส้มในที่มืดมากอาจไม่ผ่าน `V ≥ 45%`;
   วัตถุสีส้มน้ำตาล เช่น โต๊ะไม้ ผ่านด่านสีได้และต้องพึ่งเกณฑ์ความมั่นใจของโมเดล
4. Shape Detection API (`FaceDetector`) ไม่มีในเบราว์เซอร์ส่วนใหญ่ ด่านสีจึงเป็นตัวกรองหลักที่กันภาพคน
5. ค่าตั้งค่า AI ที่ Admin เปลี่ยน จะมีผลกับแท็บที่ผู้ใช้อื่นเปิดค้างไว้เมื่อกลับมาโฟกัสหรือรีโหลดหน้า
   ไม่ได้อัปเดตแบบเรียลไทม์
6. ยังไม่มี Service Worker จึงใช้งานแบบออฟไลน์ไม่ได้ (ต้องเชื่อมต่อเพื่อโหลดหน้าและข้อมูลโรค)
7. ระบบไม่เก็บภาพที่สแกน (เก็บเฉพาะผลลัพธ์) จึงยังนำข้อมูลจริงกลับไปฝึกโมเดลเพิ่มไม่ได้

### 5.3 แนวทางการพัฒนาต่อยอด

1. **เก็บภาพ Thumbnail สำหรับ Human-in-the-loop Retraining**: บันทึกภาพย่อ (เช่น 96×96 หรือ 240×240)
   เมื่อผู้ใช้ยินยอม ให้ผู้เชี่ยวชาญยืนยัน/แก้ไขผล แล้วส่งกลับไปฝึกโมเดลใน Edge Impulse
2. **บันทึกพิกัด GPS เพื่อสร้างแผนที่การระบาด**: ใช้ Geolocation API (เมื่อผู้ใช้อนุญาต)
   แสดงความหนาแน่นของโรคตามพื้นที่ในหน้า Admin
3. **เพิ่มข้อมูลฝึกคลาส `unknows`**: ภาพฉากหลัง ใบหน้าคน มือ ผนัง โต๊ะไม้ ใบพืชชนิดอื่น
   เพื่อลดการพึ่งตัวกรองสีและแก้กรณีโต๊ะไม้สีส้มน้ำตาล
4. **ย้ายค่าภาษาไปเก็บใน Cookie**: ให้เซิร์ฟเวอร์เรนเดอร์ภาษาที่ถูกต้องตั้งแต่แรก ลดการกะพริบ
   (ต้องออกแบบไม่ให้กระทบ static shell ของ `cacheComponents`)
5. **เพิ่ม Service Worker**: แคชหน้า โมเดล และข้อมูลโรค เพื่อใช้งานออฟไลน์ในสวน แล้วซิงก์ประวัติภายหลัง
6. **ทดสอบภาคสนามบนมือถือหลายรุ่น**: วัดเวลา inference ความร้อน แบตเตอรี่ และความแม่นยำกับภาพจริง
   แล้วปรับช่วงสีของ Gatekeeper และ Preset ตามสภาพแสงจริง
7. **ทดลองโมเดลที่เล็กลงโดยไม่เสียความแม่นยำ**: เช่น Quantization-aware training หรือสถาปัตยกรรมที่เล็กกว่า
   แล้วเปรียบเทียบกับ float32 ในคลาสที่ int8 ทำได้แย่ (`blackspotted_orange`)
