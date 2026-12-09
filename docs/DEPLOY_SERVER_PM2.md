# คู่มือติดตั้งและดูแลระบบ "ส้มดี" บน Windows Server ด้วย PM2 (พอร์ต 3344)

> คู่มือนี้อ้างอิงค่าจริงจาก `ecosystem.config.js`, `.env.example`, `package.json`, `next.config.ts`
> และ `lib/edge-impulse.ts` ของโปรเจกต์
> สภาพแวดล้อมเป้าหมาย: **Windows Server ของโรงเรียนที่มี IP จริง และรันหลายโปรเจกต์ผ่าน PM2**
> (พอร์ต 3000 ถูกโปรเจกต์อื่นใช้อยู่ ระบบนี้จึงใช้พอร์ต **3344**)

| ค่า | ที่มา |
|---|---|
| ชื่อแอปใน PM2 | `orange-leaf-disease` |
| คำสั่งที่ PM2 รัน | `node ./node_modules/next/dist/bin/next start -p 3344 -H 0.0.0.0` |
| โหมด | `cluster`, `instances: 2`, `autorestart: true`, `watch: false`, `max_memory_restart: "512M"` |
| ตัวแปรใน PM2 | `NODE_ENV=production`, `PORT=3344` (ค่าลับอยู่ใน `.env` เท่านั้น) |
| ไฟล์ Log | `./logs/pm2-out.log`, `./logs/pm2-error.log` (โฟลเดอร์ถูกสร้างอัตโนมัติ) |
| ฐานข้อมูล | PostgreSQL ฐาน `orange_disease`, schema `orange_leaf` |

---

## 1. ความต้องการของระบบ (Prerequisites)

| ซอฟต์แวร์ | เวอร์ชัน / หมายเหตุ |
|---|---|
| **Node.js** | **20.19 ขึ้นไป** (แนะนำ 22 LTS) — Prisma 7.10 ต้องการ `^20.19 \|\| ^22.12 \|\| >=24.0`, Next.js 16.5 ต้องการ `>=20.9.0` |
| npm | มากับ Node.js |
| **PostgreSQL** | ฐาน `orange_disease` (มีอยู่แล้วและใช้ร่วมกับแอปอื่น) พร้อมผู้ใช้ที่มีสิทธิ์สร้างตารางใน schema `orange_leaf` |
| **Git** | Git for Windows |
| **PM2** | `npm install -g pm2` |
| ตัวช่วยให้ PM2 เริ่มเองหลังรีสตาร์ต | `pm2 startup` **ไม่รองรับ Windows** ให้เลือกอย่างใดอย่างหนึ่ง (ดูด้านล่าง) |
| HTTPS | IIS + ARR + URL Rewrite + win-acme หรือ Cloudflare Tunnel (หัวข้อ 5) |

ตรวจเวอร์ชันใน PowerShell:

```powershell
node -v
npm -v
git --version
pm2 -v
```

### ให้ PM2 เริ่มทำงานเองหลังรีสตาร์ต Windows Server

เซิร์ฟเวอร์นี้มีหลายโปรเจกต์ใน PM2 อยู่แล้ว **ให้ตรวจก่อนว่าเคยตั้งไว้หรือยัง** (ถ้าโปรเจกต์อื่นกลับมาเองหลังรีสตาร์ต แปลว่าตั้งไว้แล้ว เพียงรัน `pm2 save` หลังเพิ่มแอปนี้ก็พอ)

ถ้ายังไม่เคยตั้ง เลือกแบบใดแบบหนึ่ง:

- **แบบ Windows Service (แนะนำสำหรับเซิร์ฟเวอร์ ไม่ต้องล็อกอิน)**: ใช้โปรเจกต์ `pm2-installer`
  (https://github.com/jessety/pm2-installer) ทำตาม README ของโปรเจกต์นั้น
  ซึ่งจะติดตั้ง PM2 เป็น service และสั่ง `pm2 resurrect` ตอนบูต
- **แบบเริ่มตอนผู้ใช้ล็อกอิน**: `npm install -g pm2-windows-startup` แล้ว `pm2-startup install`
  (ทำงานเมื่อมีผู้ใช้ล็อกอิน Windows เท่านั้น)

ทั้งสองแบบจะเรียกคืนรายการแอปจากไฟล์ที่บันทึกด้วย `pm2 save`

---

## 2. เตรียมซอร์สโค้ดและติดตั้ง Dependencies

### 2.1 ดึงโค้ดครั้งแรก

```powershell
cd D:\apps
git clone https://github.com/RookiesOat/Orange-leaf-disease.git orange-leaf-disease
cd orange-leaf-disease
```

(เปลี่ยน `D:\apps` เป็นโฟลเดอร์ที่ใช้เก็บโปรเจกต์บนเซิร์ฟเวอร์)

ถ้าเคย clone แล้ว:

```powershell
cd D:\apps\orange-leaf-disease
git pull
```

### 2.2 สร้างไฟล์ `.env` ก่อนติดตั้ง

`npm install` จะรัน `prisma generate` อัตโนมัติ (สคริปต์ `postinstall`) ซึ่งอ่าน `prisma.config.ts`
ที่ใช้ `DATABASE_URL` จึงควรสร้าง `.env` ก่อน (รายละเอียดหัวข้อ 3)

```powershell
Copy-Item .env.example .env
notepad .env
```

### 2.3 ติดตั้ง Dependencies

```powershell
npm ci
```

- `npm ci` ติดตั้งตาม `package-lock.json` ตรงทุกเวอร์ชัน (ใช้ `npm install` ได้ถ้าไม่มี lock file)
- **อย่าตั้ง `NODE_ENV=production` ในระบบก่อนรันคำสั่งนี้** และอย่าใช้ `--omit=dev`
  เพราะ `npm run build` ต้องใช้ devDependencies (`typescript`, `tailwindcss`, `@tailwindcss/turbopack`,
  `prisma`, `tsx` สำหรับ seed) — `NODE_ENV=production` ถูกตั้งให้เฉพาะตอน PM2 รันแอปอยู่แล้ว

### 2.4 ตรวจไฟล์โมเดล AI

ไฟล์โมเดลอยู่ใน Git และต้องมีครบ 2 ไฟล์ (**ห้ามแก้ไข ห้ามเปลี่ยนชื่อ**):

```powershell
Get-ChildItem public\model
```

| ไฟล์ | ขนาดโดยประมาณ |
|---|---|
| `public\model\edge-impulse-standalone.js` | 289,767 ไบต์ (~283 KB) |
| `public\model\edge-impulse-standalone.wasm` | 9,867,994 ไบต์ (~9.9 MB) |

---

## 3. ตั้งค่าไฟล์ `.env` และฐานข้อมูล PostgreSQL

### 3.1 ตัวแปรใน `.env` (จาก `.env.example`)

```dotenv
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/orange_disease?schema=orange_leaf"
AUTH_SECRET="change-me-to-a-long-random-string"
DEMO_LOGIN="1"
```

| ตัวแปร | ความหมาย | ค่าที่ต้องตั้ง |
|---|---|---|
| `DATABASE_URL` | การเชื่อมต่อ PostgreSQL ที่ทั้ง Prisma CLI (`prisma.config.ts`) และแอป (`lib/prisma.ts`) ใช้ | เปลี่ยน `USER`, `PASSWORD`, host/port ให้ตรงเซิร์ฟเวอร์ **ต้องลงท้าย `?schema=orange_leaf` เสมอ** (`lib/db-adapter.ts` อ่านค่านี้ ถ้าไม่มีจะใช้ `public`) ถ้ารหัสผ่านมีอักขระพิเศษ เช่น `@ # %` ต้อง URL-encode |
| `AUTH_SECRET` | คีย์ลงนาม JWT ของเซสชัน | สุ่มใหม่ **อย่างน้อย 32 ตัวอักษร** (คำสั่งด้านล่าง) ถ้าสั้นกว่า 32 การล็อกอินจะล้มเหลว |
| `DEMO_LOGIN` | `"1"` = เปิดปุ่มเข้าสู่ระบบด้วยบัญชีทดลองคลิกเดียว (`farmer1` / `admin`) ที่หน้า `/login` | `"1"` เฉพาะช่วงประกวด/สาธิต, **`"0"` เมื่อใช้งานจริง** |

สุ่ม `AUTH_SECRET` (คำสั่งจาก `.env.example`):

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

> **ห้าม** commit ไฟล์ `.env` ขึ้น Git (ถูก ignore ไว้แล้วใน `.gitignore`) และห้ามใส่ค่าลับใน `ecosystem.config.js`
> หลังแก้ `.env` ทุกครั้งต้อง `pm2 reload orange-leaf-disease` จึงจะมีผล
> การเปลี่ยน `AUTH_SECRET` ทำให้ทุกคนต้องล็อกอินใหม่

### 3.2 ⚠️ คำเตือนสำคัญเรื่องฐานข้อมูลที่ใช้ร่วมกัน

> [!WARNING]
> ฐาน `orange_disease` **ใช้ร่วมกับแอปอื่น** ซึ่งมีตารางใน schema `public`
> (`farms`, `devices`, `device_assignments`, `device_credentials`, `_prisma_migrations`)
>
> - **ห้ามรัน `npx prisma db push --accept-data-loss`** และ **ห้ามรัน `npx prisma migrate reset`** เด็ดขาด
> - **ห้ามชี้ `DATABASE_URL` ไปที่ `public`** (ลืม `?schema=orange_leaf` = ชี้ไป `public`)
>   หากรัน `db push` ในสภาพนั้น Prisma จะมองตารางของแอปอื่นเป็นส่วนเกินและเสนอให้ลบ
> - Preview SQL ทุกครั้งก่อน `db push` (หัวข้อ 3.4) และสำรองข้อมูลก่อน (หัวข้อ 7.1)

### 3.3 เตรียม schema และสิทธิ์ (ทำครั้งแรกครั้งเดียว)

เชื่อมต่อด้วย `psql` หรือ pgAdmin ในฐาน `orange_disease` แล้วรัน (เปลี่ยน `somdee_user` เป็นผู้ใช้ใน `DATABASE_URL`):

```sql
CREATE SCHEMA IF NOT EXISTS orange_leaf;
GRANT USAGE, CREATE ON SCHEMA orange_leaf TO somdee_user;
```

### 3.4 Preview SQL ก่อนสร้างตาราง (อ่านอย่างเดียว ไม่แก้ฐานข้อมูล)

```powershell
npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script
```

ตรวจผลลัพธ์ว่า:

- มีเฉพาะ `CREATE TYPE "Role"`, `CREATE TABLE "User"`, `"Disease"`, `"ScanHistory"`, `"AppSettings"`,
  index และ foreign key (ติดตั้งครั้งแรก) หรือเป็นการ **เพิ่ม** ตาราง/คอลัมน์ (ตอนอัปเดต)
- **ไม่มี** `DROP TABLE` หรือคำสั่งที่แตะตาราง `farms`, `devices`, `device_*`, `_prisma_migrations`
- ถ้าเห็นคำสั่งลบ ให้หยุดและตรวจ `DATABASE_URL` ทันที

### 3.5 สร้างตารางและใส่ข้อมูลเริ่มต้น

```powershell
npx prisma db push
```

```powershell
npx prisma db seed
```

`db seed` (ไฟล์ `prisma/seed.ts`) ทำ 3 อย่างแบบ upsert (รันซ้ำได้):

1. ข้อมูลโรค 11 คลาส ภาษาไทย + อังกฤษ (เขียนทับเนื้อหาโรคด้วยค่าจากไฟล์ seed)
2. แถว `AppSettings` (`id = 1`) ค่าเริ่มต้น 0.85 / 0.05 / เปิดตัวกรองสี — **ไม่เขียนทับ** ค่าที่ Admin ตั้งไว้แล้ว
3. บัญชีเริ่มต้น 2 บัญชี

| บัญชี | รหัสผ่าน | สิทธิ์ |
|---|---|---|
| `admin` | `admin1234` | ADMIN |
| `farmer1` | `123456` | USER |

> [!IMPORTANT]
> - **เปลี่ยนรหัสผ่าน `admin` ทันทีหลังติดตั้ง**: ล็อกอิน → `/admin` → แท็บ "ผู้ใช้งาน" → แก้ไข `admin` → ช่อง "รีเซ็ตรหัสผ่าน"
>   (หรือสร้างบัญชี Admin ใหม่ของตัวเองแล้วลบ `admin` เดิม)
> - **การรัน `db seed` ซ้ำจะรีเซ็ตรหัสผ่านและสิทธิ์ของ `admin` และ `farmer1` กลับเป็นค่าเริ่มต้น**
>   หลังรันซ้ำต้องเปลี่ยนรหัสผ่านใหม่ทุกครั้ง
> - ถ้าไม่ใช้บัญชีทดลอง ให้ลบ `farmer1` และตั้ง `DEMO_LOGIN="0"`

---

## 4. Build และสั่งรันด้วย PM2 (พอร์ต 3344)

### 4.1 ตรวจว่าพอร์ต 3344 ว่าง

```powershell
Get-NetTCPConnection -LocalPort 3344 -State Listen -ErrorAction SilentlyContinue
```

ถ้าไม่มีผลลัพธ์แสดงว่าพอร์ตว่าง

### 4.2 Build

```powershell
npm run build
```

ต้องเห็น `✓ Compiled successfully` และรายการ route (เช่น `/api/settings`, `/admin`)

### 4.3 สั่งรันครั้งแรก

โฟลเดอร์ `logs\` ถูกสร้างอัตโนมัติโดย `ecosystem.config.js` (สร้างเองได้ด้วย `New-Item -ItemType Directory -Force logs`)

```powershell
pm2 start ecosystem.config.js
```

```powershell
pm2 save
```

ทดสอบจากตัวเซิร์ฟเวอร์:

```powershell
Invoke-RestMethod http://127.0.0.1:3344/api/settings
```

ควรได้ค่า `minConfidence 0.85`, `maxUnknownScore 0.05`, `colorGatekeeperEnabled True`

### 4.4 คำสั่ง PM2 ที่ใช้บ่อย

| คำสั่ง | ใช้ทำอะไร |
|---|---|
| `pm2 status` | ดูสถานะทุกแอปบนเซิร์ฟเวอร์ (ควรเห็น `orange-leaf-disease` 2 instance สถานะ `online`) |
| `pm2 logs orange-leaf-disease` | ดู log แบบสดของแอปนี้ (กด Ctrl+C เพื่อออก) |
| `pm2 logs orange-leaf-disease --lines 200` | ดู log ย้อนหลัง 200 บรรทัด |
| `pm2 monit` | หน้าจอติดตาม CPU/RAM แบบเรียลไทม์ |
| `pm2 reload orange-leaf-disease` | รีโหลดแบบไม่หยุดบริการ (ทีละ instance) หลัง build ใหม่หรือแก้ `.env` |
| `pm2 restart orange-leaf-disease` | หยุดแล้วเริ่มใหม่ทันที (มีช่วงหยุดสั้น ๆ) |
| `pm2 stop orange-leaf-disease` | หยุดแอปนี้ชั่วคราว |
| `pm2 delete orange-leaf-disease` | ลบแอปนี้ออกจาก PM2 (ต้อง `pm2 save` ต่อ) |
| `pm2 describe orange-leaf-disease` | ดูรายละเอียด (path, log file, จำนวน restart) |
| `pm2 save` | บันทึกรายการแอปปัจจุบันให้กลับมาหลังรีสตาร์ต |

> [!CAUTION]
> เซิร์ฟเวอร์นี้มีหลายโปรเจกต์ใน PM2 — ระบุชื่อ `orange-leaf-disease` ทุกครั้ง
> **อย่าใช้** `pm2 reload all`, `pm2 restart all`, `pm2 delete all` หรือ `pm2 kill` เพราะจะกระทบโปรเจกต์อื่น

---

## 5. HTTPS / Reverse Proxy และ Firewall (จำเป็นสำหรับกล้องสดบนมือถือ)

### 5.1 ทำไมเข้า `http://<IP-จริง>:3344` แล้วเปิดกล้องสดไม่ได้

เบราว์เซอร์อนุญาต `navigator.mediaDevices.getUserMedia()` (กล้อง) เฉพาะใน **Secure Context**
คือหน้าเว็บที่โหลดผ่าน `https://` หรือ `http://localhost` เท่านั้น
การเข้าผ่าน `http://<IP>:3344` จาก Android Chrome หรือ iOS Safari จึงเปิดกล้องสดไม่ได้
(ปุ่ม "ถ่าย/เลือกรูป" ยังใช้ได้เพราะใช้ `<input type="file">`)

วิธีแก้คือให้ผู้ใช้เข้าผ่าน **โดเมนที่มีใบรับรอง HTTPS** โดยมี Reverse Proxy รับ HTTPS แล้วส่งต่อไปที่
`http://127.0.0.1:3344` ตัว Node.js ไม่ต้องตั้ง HTTPS เอง

เรื่อง Cookie: `lib/auth.ts` (`isHttps()`) ตั้ง Cookie `somdee_session` เป็น `Secure` เมื่อเบราว์เซอร์ใช้ HTTPS
โดยดูจาก header ที่ proxy ส่งมา: `X-Forwarded-Proto: https`, `Forwarded: proto=https`,
`CF-Visitor` (Cloudflare) หรือ `X-ARR-SSL` (IIS ARR) อย่างใดอย่างหนึ่ง

### 5.2 แนวทางที่ 1: IIS Reverse Proxy (ARR + URL Rewrite) + SSL ด้วย win-acme (Let's Encrypt)

เหมาะเมื่อเซิร์ฟเวอร์โรงเรียนใช้ IIS อยู่แล้วบนพอร์ต 80/443 และมีโดเมน/ซับโดเมนชี้มาที่ IP จริง
(เช่น `somdee.school.ac.th` → A record เป็น IP ของเซิร์ฟเวอร์)

1. **ติดตั้งโมดูล IIS**: *URL Rewrite* และ *Application Request Routing (ARR) 3.0*
   (ดาวน์โหลดจากเว็บไซต์ Microsoft IIS)
2. **เปิด Proxy ใน ARR**: IIS Manager → คลิกชื่อเซิร์ฟเวอร์ → *Application Request Routing Cache* →
   *Server Proxy Settings…* → ติ๊ก **Enable proxy** → Apply
3. **สร้าง Site**: IIS Manager → Sites → *Add Website…*
   - Site name: `somdee`, Physical path: โฟลเดอร์ว่าง เช่น `C:\inetpub\somdee` (ใช้เก็บ `web.config` เท่านั้น)
   - Binding: `http`, port `80`, Host name `somdee.school.ac.th`
4. **อนุญาต server variable**: เลือก Site `somdee` → *URL Rewrite* → *View Server Variables…* → *Add…*
   → `HTTP_X_FORWARDED_PROTO`
5. **วาง `web.config`** ใน `C:\inetpub\somdee\web.config`:

   ```xml
   <?xml version="1.0" encoding="UTF-8"?>
   <configuration>
     <system.webServer>
       <rewrite>
         <rules>
           <!-- บังคับเปลี่ยน http เป็น https -->
           <rule name="Redirect to HTTPS" stopProcessing="true">
             <match url="(.*)" />
             <conditions>
               <add input="{HTTPS}" pattern="^OFF$" />
               <add input="{REQUEST_URI}" pattern="^/\.well-known/acme-challenge/" negate="true" />
             </conditions>
             <action type="Redirect" url="https://{HTTP_HOST}/{R:1}" redirectType="Permanent" />
           </rule>
           <!-- ส่งต่อไปที่ Next.js บนพอร์ต 3344 -->
           <rule name="Proxy to SomDee 3344" stopProcessing="true">
             <match url="(.*)" />
             <serverVariables>
               <set name="HTTP_X_FORWARDED_PROTO" value="https" />
             </serverVariables>
             <action type="Rewrite" url="http://127.0.0.1:3344/{R:1}" />
           </rule>
         </rules>
       </rewrite>
     </system.webServer>
   </configuration>
   ```

6. **ขอใบรับรอง Let's Encrypt ด้วย win-acme**: ดาวน์โหลด win-acme (https://www.win-acme.com/)
   แตกไฟล์แล้วรัน `wacs.exe` ในฐานะ Administrator → เลือก *Create certificate (default settings)* →
   เลือก Site `somdee` → ระบบจะยืนยันโดเมน สร้าง binding `https` พอร์ต 443 และตั้ง Scheduled Task ต่ออายุอัตโนมัติ
   (โดเมนต้องชี้มาที่เซิร์ฟเวอร์ และพอร์ต 80 ต้องเข้าจากอินเทอร์เน็ตได้ระหว่างยืนยัน)
7. **ทดสอบ**: เปิด `https://somdee.school.ac.th` บนมือถือ → กด "เปิดกล้องสด" → อนุญาตกล้อง →
   ล็อกอินแล้วรีเฟรชหน้า ต้องยังล็อกอินอยู่

หมายเหตุ: ARR ใส่ header `X-ARR-SSL` ให้เองเมื่อคำขอเข้ามาทาง HTTPS ระบบจึงตั้ง Cookie `Secure` ได้
แม้ลืมขั้นตอนที่ 4 แต่แนะนำให้ตั้ง `X-Forwarded-Proto` ไว้เป็นมาตรฐาน

### 5.3 แนวทางที่ 2: Cloudflare

> [!NOTE]
> Cloudflare แบบ DNS Proxy (เมฆสีส้ม) ส่งต่อ HTTP ได้เฉพาะบางพอร์ตเท่านั้น (เช่น 80, 8080, 443, 8443)
> **ไม่รวมพอร์ต 3344** จึงชี้ DNS ตรงมาที่ `IP:3344` ไม่ได้ ให้เลือกอย่างใดอย่างหนึ่ง:
> (ก) Cloudflare DNS Proxy → IIS บนพอร์ต 80/443 ตามแนวทางที่ 1 หรือ (ข) **Cloudflare Tunnel** (แนะนำ)

**Cloudflare Tunnel** ไม่ต้องเปิดพอร์ตขาเข้าบนไฟร์วอลล์ และไม่ต้องจัดการใบรับรองเอง
(ต้องมีโดเมนที่ใช้ DNS ของ Cloudflare)

1. Cloudflare Dashboard → *Zero Trust* → *Networks* → *Tunnels* → *Create a tunnel* → เลือก **Cloudflared**
   → ตั้งชื่อ เช่น `somdee-server`
2. เลือกระบบ **Windows** แล้วทำตามที่หน้าจอแสดง: ติดตั้ง `cloudflared` และรันคำสั่ง
   `cloudflared.exe service install <TOKEN>` ใน PowerShell แบบ Administrator (Token ได้จากหน้าจอนั้น)
   — cloudflared จะเป็น Windows Service และเริ่มเองหลังรีสตาร์ต
3. แท็บ *Public Hostname* → *Add a public hostname*:
   - Subdomain/Domain: เช่น `somdee` . `school.ac.th`
   - Service: Type **HTTP**, URL **`localhost:3344`**
4. บันทึก แล้วเปิด `https://somdee.school.ac.th` บนมือถือเพื่อทดสอบกล้องและการล็อกอิน

Cloudflare ส่ง `X-Forwarded-Proto: https` และ `CF-Visitor: {"scheme":"https"}` มาให้อยู่แล้ว
Cookie `somdee_session` จึงได้ `Secure` โดยไม่ต้องตั้งค่าเพิ่ม

### 5.4 Windows Firewall สำหรับพอร์ต 3344

`ecosystem.config.js` สั่ง `-H 0.0.0.0` แอปจึงรับการเชื่อมต่อจากทุกเครือข่ายการ์ด หากมีกฎไฟร์วอลล์อนุญาต

- **ใช้ Reverse Proxy บนเครื่องเดียวกัน หรือ Cloudflare Tunnel**: proxy เชื่อมต่อผ่าน `127.0.0.1`
  **ไม่ต้องเปิดพอร์ต 3344** ให้ตรวจว่าไม่มีกฎที่อนุญาต `node.exe` หรือพอร์ต 3344 จากอินเทอร์เน็ต:

  ```powershell
  Get-NetFirewallPortFilter | Where-Object LocalPort -eq 3344 | Get-NetFirewallRule | Format-Table DisplayName, Enabled, Direction, Action
  ```

  ```powershell
  Get-NetFirewallApplicationFilter | Where-Object Program -like "*node.exe" | Get-NetFirewallRule | Format-Table DisplayName, Enabled, Direction, Action, Profile
  ```

  ถ้าเจอกฎ Allow สำหรับ `node.exe` ใน Profile `Public` ให้พิจารณาปิด (อาจกระทบโปรเจกต์ Node อื่นบนเครื่อง ตรวจก่อน)

- **ต้องการทดสอบจากเครื่องในวง LAN ของโรงเรียนเท่านั้น** (PowerShell แบบ Administrator):

  ```powershell
  New-NetFirewallRule -DisplayName "SomDee 3344 (LAN only)" -Direction Inbound -Protocol TCP -LocalPort 3344 -RemoteAddress LocalSubnet -Action Allow
  ```

  การเข้าผ่าน `http://<IP-ในวง LAN>:3344` ใช้ได้ทุกฟังก์ชัน **ยกเว้นกล้องสด** (ใช้ปุ่มถ่าย/เลือกรูปแทน)

---

## 6. อัปเดตเวอร์ชันใหม่ (Zero-Downtime Update) และการเปลี่ยนโมเดล AI

### 6.1 ลำดับคำสั่งอัปเดตโค้ด

```powershell
cd D:\apps\orange-leaf-disease
git pull
```

```powershell
npm ci
```

```powershell
npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script
```

- ถ้าผลลัพธ์ **ว่าง** (หรือมีเพียงคอมเมนต์ว่าไม่มีความต่าง) ข้ามไปขั้น build
- ถ้ามี SQL ให้ตรวจตามหัวข้อ 3.4 (ต้องเป็นการเพิ่มเท่านั้น) → สำรองข้อมูล (หัวข้อ 7.1) → `npx prisma db push`
- รัน `npx prisma db seed` เฉพาะเมื่อข้อมูลโรคใน `prisma/seed.ts` เปลี่ยน และจำไว้ว่าจะรีเซ็ตรหัสผ่าน `admin` / `farmer1`

```powershell
npm run build
```

```powershell
pm2 reload orange-leaf-disease
```

- `pm2 reload` รีสตาร์ตทีละ instance (cluster 2 ตัว) ผู้ใช้จึงไม่เห็นเว็บล่ม
- ถ้า `npm run build` ล้มเหลว **อย่า reload** ให้แก้ปัญหาก่อน
- การ build เขียนทับโฟลเดอร์ `.next` ขณะแอปเดิมยังรันอยู่ ผู้ที่เปิดหน้าเว็บค้างไว้อาจต้องรีเฟรชหนึ่งครั้ง
  แนะนำให้อัปเดตนอกเวลาใช้งานหลัก

### 6.2 ข้อควรระวังเมื่อเปลี่ยนไฟล์โมเดล AI (`.wasm`)

`next.config.ts` ส่งไฟล์ใน `/model/*` พร้อม `Cache-Control: public, max-age=31536000, immutable`
เบราว์เซอร์ของผู้ใช้จึง **เก็บโมเดลเดิมไว้นานถึง 1 ปี และไม่ถามเซิร์ฟเวอร์ซ้ำ**
ถ้าวางไฟล์ใหม่ทับชื่อเดิม ผู้ใช้เดิมจะยังใช้โมเดลเก่าต่อไป

แนวทางที่ถูกต้อง (ทำบนเครื่องพัฒนา แล้ว commit ก่อนนำขึ้นเซิร์ฟเวอร์):

1. วางไฟล์ export ใหม่จาก Edge Impulse ไว้ใน **path ใหม่** เช่น `public/model/v2/`
   (ไม่ต้องเปลี่ยนชื่อไฟล์ภายใน เพราะไฟล์ `.js` เรียก `.wasm` ตามชื่อเดิม)
2. แก้ `lib/edge-impulse.ts` ให้ชี้ path ใหม่ทั้งสองจุด:
   - `SCRIPT_SRC` เช่น `"/model/v2/edge-impulse-standalone.js"`
   - `locateFile` เช่น `` (path) => `/model/v2/${path}` ``
3. ตรวจว่าชื่อคลาสของโมเดลใหม่ตรงกับ `Disease.label` ในฐานข้อมูลทุกตัวอักษร (รวม `unknows`)
   ถ้ามีคลาสใหม่ต้องเพิ่มใน `prisma/seed.ts` แล้วรัน seed (และเปลี่ยนรหัสผ่าน admin ใหม่)
4. ทดสอบ แล้ว deploy ตามหัวข้อ 6.1
5. ลบโฟลเดอร์โมเดลเก่าได้หลังผู้ใช้ทุกคนได้รับเวอร์ชันใหม่แล้ว

---

## 7. สำรองข้อมูล (Backup) และแก้ปัญหาที่พบบ่อย (Troubleshooting)

### 7.1 สำรองเฉพาะ schema `orange_leaf`

ใช้ `pg_dump` ที่มากับ PostgreSQL (เช่น `C:\Program Files\PostgreSQL\<เวอร์ชัน>\bin\pg_dump.exe`)

```powershell
New-Item -ItemType Directory -Force D:\backups\somdee
```

```powershell
pg_dump -h localhost -p 5432 -U somdee_user -d orange_disease -n orange_leaf -F c -f "D:\backups\somdee\orange_leaf_$(Get-Date -Format yyyyMMdd_HHmm).dump"
```

- `-n orange_leaf` = เฉพาะ schema ของระบบนี้ ไม่รวมตารางของแอปอื่นใน `public`
- `-F c` = รูปแบบ custom (บีบอัด ใช้กับ `pg_restore`)
- สำรองไฟล์ `.env` แยกไว้ในที่ปลอดภัยด้วย (มีรหัสผ่านฐานข้อมูลและ `AUTH_SECRET`)

ดูรายการในไฟล์สำรอง:

```powershell
pg_restore -l "D:\backups\somdee\<ไฟล์>.dump"
```

กู้คืน (เขียนทับเฉพาะ object ใน `orange_leaf` — หยุดแอปก่อนด้วย `pm2 stop orange-leaf-disease`):

```powershell
pg_restore -h localhost -p 5432 -U somdee_user -d orange_disease -n orange_leaf --clean --if-exists "D:\backups\somdee\<ไฟล์>.dump"
```

แนะนำตั้ง Windows Task Scheduler ให้รันคำสั่ง `pg_dump` ทุกวัน และใช้ไฟล์ `pgpass.conf`
(`%APPDATA%\postgresql\pgpass.conf`) แทนการพิมพ์รหัสผ่าน

### 7.2 ปัญหาที่พบบ่อยและวิธีแก้

| อาการ | สาเหตุที่เป็นไปได้ | วิธีแก้ |
|---|---|---|
| มือถือกด "เปิดกล้องสด" แล้วขึ้นว่าเปิดกล้องไม่ได้ | เข้าผ่าน `http://<IP>:3344` ซึ่งไม่ใช่ Secure Context | เข้าผ่าน `https://` ตามหัวข้อ 5 ระหว่างนั้นใช้ปุ่ม "ถ่าย/เลือกรูป" |
| เปิดกล้องได้แต่ภาพดำ/ขึ้นว่าไม่มีสิทธิ์ | ผู้ใช้เคยกดปฏิเสธสิทธิ์กล้อง หรือแอปอื่นใช้กล้องอยู่ | ตั้งค่าเว็บไซต์ในเบราว์เซอร์ → อนุญาตกล้อง แล้วรีเฟรช ปิดแอปกล้องอื่น |
| ล็อกอินสำเร็จแต่รีเฟรชแล้วหลุด (ผ่าน HTTPS/Proxy) | Proxy ไม่ส่ง header บอกว่าเป็น HTTPS หรือ proxy ส่งไปยังโดเมน/พอร์ตอื่นที่ cookie ไม่ตรง | ตั้ง `HTTP_X_FORWARDED_PROTO=https` ใน IIS (หัวข้อ 5.2) และเข้าด้วยโดเมนเดียวกันเสมอ ตรวจ Set-Cookie ใน DevTools → Network ว่ามี `somdee_session` |
| ล็อกอินไม่ได้เลย ขึ้นข้อผิดพลาดภายในระบบ | `AUTH_SECRET` ไม่ได้ตั้งหรือสั้นกว่า 32 ตัว | แก้ `.env` แล้ว `pm2 reload orange-leaf-disease` ดู `logs\pm2-error.log` |
| `pm2 status` แสดง `errored` หรือ restart วนซ้ำ, log มี `EADDRINUSE :::3344` | พอร์ต 3344 ถูกโปรแกรมอื่นใช้ | `Get-NetTCPConnection -LocalPort 3344 -State Listen` แล้ว `Get-Process -Id <OwningProcess>` เพื่อดูว่าใครใช้ ปิดโปรแกรมนั้นหรือเปลี่ยนพอร์ตใน `args` และ `env.PORT` ของ `ecosystem.config.js` (และปลายทางของ proxy) |
| หน้าเว็บขึ้น "ฐานข้อมูลยังไม่ได้สร้างตาราง" (`db.notReady`) หรือ log มี `P2021` / table does not exist | ลืม `?schema=orange_leaf` ใน `DATABASE_URL` แอปจึงหาตารางใน `public` หรือยังไม่ได้ `db push` | เพิ่ม `?schema=orange_leaf` → `pm2 reload orange-leaf-disease` ถ้ายังไม่มีตารางให้ทำหัวข้อ 3.4–3.5 (**ห้าม** `db push` ขณะ URL ชี้ `public`) |
| ขึ้น "ไม่สามารถเชื่อมต่อฐานข้อมูลได้" (`db.unreachable`) | PostgreSQL ไม่ทำงาน, host/port/รหัสผ่านผิด, `pg_hba.conf` ไม่อนุญาต | ตรวจ service PostgreSQL และค่าใน `DATABASE_URL` ทดสอบด้วย `psql` |
| ป้ายสถานะโมเดลขึ้น "โหลดโมเดลไม่ได้" / ข้อความ "โหลดโมเดลไม่สำเร็จ", DevTools แสดง 404 ที่ `/model/edge-impulse-standalone.js` หรือ `.wasm` | ไฟล์ใน `public\model\` หายหรือไม่ได้ pull มา, proxy ไม่ส่งต่อ path `/model/` | `Get-ChildItem public\model` ต้องมี 2 ไฟล์ (หัวข้อ 2.4) ทดสอบ `http://127.0.0.1:3344/model/edge-impulse-standalone.wasm` บนเซิร์ฟเวอร์ ถ้าได้ 200 แต่ผ่านโดเมนไม่ได้ ให้ตรวจกฎ proxy |
| เปลี่ยนโมเดลแล้วผู้ใช้ยังได้ผลแบบเดิม | เบราว์เซอร์แคชโมเดลเก่า (`immutable` 1 ปี) | ใช้ path ใหม่และแก้ `SCRIPT_SRC` / `locateFile` ตามหัวข้อ 6.2 |
| `npm run build` ล้มเหลว หา `typescript` หรือ `tailwindcss` ไม่เจอ | ติดตั้งโดยไม่มี devDependencies (`NODE_ENV=production` หรือ `--omit=dev`) | ล้าง `NODE_ENV` ใน session แล้ว `npm ci` ใหม่ |
| `npm ci` ล้มเหลวที่ `prisma generate` ด้วยข้อความ `PrismaConfigEnvError: Cannot resolve environment variable: DATABASE_URL` | ยังไม่มี `.env` / `DATABASE_URL` | สร้าง `.env` ตามหัวข้อ 2.2 แล้วรันใหม่ |
| แก้ `.env` แล้วไม่มีผล | แอปอ่าน `.env` ตอนเริ่มเท่านั้น | `pm2 reload orange-leaf-disease` |
| หลังรีสตาร์ตเซิร์ฟเวอร์แอปไม่กลับมา | ยังไม่ได้ `pm2 save` หรือไม่ได้ตั้ง PM2 ให้เริ่มเอง | `pm2 start ecosystem.config.js` → `pm2 save` และตั้งค่าตามหัวข้อ 1 |
| PM2 restart เองบ่อย | ใช้หน่วยความจำเกิน `max_memory_restart: "512M"` | ดู `pm2 monit` และ `logs\pm2-error.log` ถ้าจำเป็นปรับค่านี้ใน `ecosystem.config.js` |



