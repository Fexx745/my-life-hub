# My Life Hub

เว็บแอปพลิเคชันแบบ **Modular Monolith (Personal Life Hub)** สำหรับจัดการรายรับ–รายจ่าย งบประมาณ ค่ารายเดือน โน้ตส่วนตัว และการแจ้งเตือนผ่าน LINE สำหรับใช้งานส่วนตัวและกลุ่มเพื่อน

## Tech Stack
- **Framework**: Next.js 16 (App Router) + TypeScript (Strict Mode)
- **UI**: Tailwind CSS v4 + `shadcn/ui` (`base-nova`) + `lucide-react` + `sonner` + Recharts
- **Date & Money**: `dayjs` (`Asia/Bangkok`) + `decimal.js`
- **Auth**: JWT Session (`jose`, `HttpOnly` Cookie) + LINE LIFF (`@line/liff`)
- **Database**: Prisma + Neon PostgreSQL (สลับกับ Mock Store ได้ผ่าน `USE_MOCK`)

---

## 1. การรันและทดสอบในโหมด Mock (`USE_MOCK=true`)

สร้างไฟล์ `.env.local` (หรือแก้ไข `.env`) โดยตั้งค่า:

```env
USE_MOCK=true
```

จากนั้นรัน:

```bash
pnpm install
pnpm dev
```

เปิดเบราว์เซอร์ไปที่ `http://localhost:3000`:
- หน้า `/login` จะมีตัวเลือกจำลองเข้าสู่ระบบเป็น **แอดมิน**, **เพื่อน (สมาชิก)**, หรือ **ผู้ใช้ใหม่** (รหัสเชิญตัวอย่าง: `FRIEND2026`, `LIFEHUB99`)
- หน้า `/dev/line-preview` ใช้ทดสอบพิมพ์คำสั่งเข้า LINE Webhook (`"สรุป"`, `"ข้าว 60"`, `"note ซื้อนมโอ๊ต"`) และทดสอบยิง Cron Endpoints
- กดปุ่ม **รีเซ็ตข้อมูล Mock** ได้จากหน้า `/dashboard` หรือ `/settings`

---

## 2. ขั้นตอนสลับเป็นโหมดจริง (`USE_MOCK=false`)

เมื่อพร้อมใช้งานกับ **Neon PostgreSQL** และ **LINE Developers** จริง ให้ทำตามขั้นตอนต่อไปนี้:

### ขั้นที่ 1: ตั้งค่าตัวแปรแวดล้อม (`.env.local` หรือ Vercel Environment Variables)

```env
USE_MOCK=false
AUTH_SESSION_SECRET="ใส่สตริงสุ่มความยาวอย่างน้อย-32-ตัวอักษร"

# Neon PostgreSQL
DATABASE_URL="postgresql://USER:PASSWORD@HOST/DB?sslmode=require"
DIRECT_URL="postgresql://USER:PASSWORD@HOST/DB?sslmode=require"

# LINE Login / LIFF
LINE_CHANNEL_ID="your-line-login-channel-id"
NEXT_PUBLIC_LIFF_ID="your-liff-id"

# LINE Messaging API
LINE_CHANNEL_SECRET="your-messaging-api-channel-secret"
LINE_CHANNEL_ACCESS_TOKEN="your-messaging-api-channel-access-token"

# Cron Security
CRON_SECRET="ใส่สตริงสุ่มสำหรับ-Cron-Authorization"
```

> **หมายเหตุ**: เมื่อ `USE_MOCK=false` endpoint เฉพาะโหมด Mock (`/api/auth/mock-login`, `/api/dev/*`, `/dev/line-preview`) จะคืน `404 Not Found` อัตโนมัติ

### ขั้นที่ 2: สร้างตารางฐานข้อมูลและ Seed หมวดหมู่เริ่มต้น

```bash
pnpm prisma generate
pnpm prisma db push
pnpm tsx prisma/seed.ts
```

### ขั้นที่ 3: ตั้งค่า LINE Developers Console
1. **LINE Login + LIFF**: สร้าง LIFF App ชี้ Endpoint URL มาที่ `https://<your-domain>/login` แล้วนำ `LIFF ID` มาใส่ใน `NEXT_PUBLIC_LIFF_ID` และ `Channel ID` ใน `LINE_CHANNEL_ID`
2. **LINE Messaging API**: ตั้ง Webhook URL เป็น `https://<your-domain>/api/line/webhook` และเปิด **Use webhook** แล้วนำ `Channel secret` และ `Channel access token` มาใส่ใน env

### ขั้นที่ 4: ตั้งค่า Cron Jobs (เช่น Vercel Cron หรือ GitHub Actions)
ตั้ง schedule ยิง `POST` พร้อม Header `Authorization: Bearer <CRON_SECRET>` ไปยัง:
- `/api/cron/weekly-summary` (ทุกวันอาทิตย์)
- `/api/cron/monthly-summary` (ทุกวันที่ 1 ของเดือน)
- `/api/cron/subscription-reminder` (ทุกเช้าเวลา 08:00 น. เวลาไทย)
