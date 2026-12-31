โปรเจกต์นี้ใช้ Next.js + `prisma@7.10.1` + `@prisma/client@7.10.1` (client generate ไปที่ `@prisma/client` แล้ว) และกำลังจะเชื่อมฐานข้อมูล PostgreSQL (Neon) จริง แต่เพิ่งติด 2 error นี้:

1. `pnpm exec prisma db push`
   -> `Loaded Prisma config from prisma.config.ts.`
   -> `Error: Connection url is empty. See https://pris.ly/d/config-url`

2. `pnpm exec tsx prisma/seed.ts`
   -> `PrismaClientInitializationError: PrismaClient was instantiated without any options. A driver adapter is required to connect to your database.`

ช่วยแก้ไขทั้งหมดให้เข้ากับ Prisma 7.10.1 โดยทำตามลำดับนี้ (ห้ามอ่านหรือแสดงค่า secret จริงจากไฟล์ `.env` / `.env.local` ในแชท):

1. **ตรวจสอบไฟล์ที่เกี่ยวข้องก่อนแก้**
   - ตรวจ `package.json`, `prisma.config.ts`, `prisma/schema.prisma`, `prisma/seed.ts`, และ `src/lib/prisma.ts`
   - ค้นหาใน `src/` ว่ามีจุดอื่นที่เรียก `new PrismaClient` อีกหรือไม่
   - เช็กเฉพาะว่ามีชื่อตัวแปร `DATABASE_URL` และ `DIRECT_URL` ใน `.env.local` หรือ `.env` หรือไม่ และค่าเป็นว่าง (`""`) หรือไม่ (ห้ามพิมพ์ค่าจริงออกมา)

2. **ติดตั้งแพ็กเกจที่จำเป็น (ถ้ายังไม่มี)**
   - Dependencies: `@prisma/adapter-pg` (เลือกเวอร์ชันที่เข้ากับ Prisma 7.10.1), `pg`, `dotenv`
   - DevDependencies: `@types/pg`
   - หากรัน `pnpm add` แล้วติด `ERR_PNPM_IGNORED_BUILDS` ให้แจ้งฉันว่าต้องอนุญาต build script ตัวไหน

3. **แก้ไข `prisma.config.ts`**
   - โหลด `.env.local` และ `.env` ด้วย `dotenv` (ระวังเคสที่ `.env.local` มีตัวแปรเป็น `""` ว่างไว้ ให้ไม่ไปบังค่าจริงใน `.env` หรือดึงตัวแรกที่ไม่เป็นค่าว่าง)
   - คงค่า config อื่นๆ ในไฟล์เดิมไว้ และตั้ง `datasource.url` เป็น `process.env.DIRECT_URL || process.env.DATABASE_URL || ""` (ให้ความสำคัญกับ `DIRECT_URL` ก่อนสำหรับ `db push`)

4. **ตรวจสอบ `prisma/schema.prisma`**
   - เช็กว่าไม่มี syntax ของ Prisma รุ่นเก่าที่ขัดกับ `prisma.config.ts` ใน Prisma 7
   - คงการ generate ไปที่ `@prisma/client` ตามเดิม (ไม่เปลี่ยนไป `./generated/prisma/client` เพื่อไม่ให้ import พังทั่วโปรเจกต์)

5. **แก้ไข `prisma/seed.ts`**
   - โหลด `.env.local` และ `.env` ด้วย `dotenv` (จัดการเคสค่าว่างเหมือนข้อ 3)
   - คง `import { PrismaClient } from "@prisma/client"`
   - ใช้ `DIRECT_URL || DATABASE_URL` (ถ้าไม่มีหรือว่างให้ throw error ชัดเจน) แล้วสร้าง `const adapter = new PrismaPg({ connectionString })` จาก `@prisma/adapter-pg` และส่งเข้า `new PrismaClient({ adapter })`
   - จัดการปิด connection (`await prisma.$disconnect()`) และหากมี `pg.Pool` ให้ปิดให้เรียบร้อยเมื่อ seed จบเพื่อไม่ให้ process ค้าง

6. **แก้ไข `src/lib/prisma.ts` (และจุดอื่นที่พบ `new PrismaClient`)**
   - คงโครงสร้าง Lazy initialization เดิมไว้ ห้ามเชื่อมต่อ DB หรือ throw error เมื่อ `USE_MOCK=true`
   - เมื่อเชื่อมจริงให้สร้าง `PrismaPg` adapter ด้วย `DATABASE_URL` (pooled connection ของ Neon) และส่งเข้า `new PrismaClient({ adapter })` พร้อมเก็บ singleton บน `globalThis` ใน dev
   - คง `import { PrismaClient } from "@prisma/client"`

7. **ตรวจสอบหลังแก้เสร็จ**
   - รัน `pnpm exec prisma generate` และ `pnpm exec tsc --noEmit`
   - รายงานรายการไฟล์ที่แก้ทั้งหมด, ผลการรันคำสั่ง, และแจ้งฉันหาก `DATABASE_URL` / `DIRECT_URL` ใน `.env.local` หรือ `.env` ยังว่างอยู่ก่อนฉันรัน `prisma db push` และ `seed.ts` เอง