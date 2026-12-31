import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

function resolveEnvValue(key: string): string {
  const fromProcess = process.env[key]?.trim();
  if (fromProcess) return fromProcess;

  for (const file of [".env.local", ".env"]) {
    const filePath = path.resolve(process.cwd(), file);
    if (!fs.existsSync(filePath)) continue;
    const parsed = dotenv.parse(fs.readFileSync(filePath));
    const val = parsed[key]?.trim();
    if (val) return val;
  }

  return "";
}

const DEFAULT_CATEGORIES = [
  { name: "เงินเดือน", type: "INCOME", icon: "Briefcase", color: "#10b981" },
  { name: "รายได้เสริม", type: "INCOME", icon: "Sparkles", color: "#06b6d4" },
  { name: "โบนัส/อื่นๆ", type: "INCOME", icon: "Gift", color: "#8b5cf6" },
  { name: "อาหารและเครื่องดื่ม", type: "EXPENSE", icon: "Utensils", color: "#f97316" },
  { name: "เดินทาง", type: "EXPENSE", icon: "Car", color: "#3b82f6" },
  { name: "ที่อยู่อาศัย/บิล", type: "EXPENSE", icon: "Home", color: "#ef4444" },
  { name: "ช้อปปิ้ง", type: "EXPENSE", icon: "ShoppingBag", color: "#ec4899" },
  { name: "บันเทิง/สตรีมมิ่ง", type: "EXPENSE", icon: "Tv", color: "#a855f7" },
  { name: "สุขภาพ", type: "EXPENSE", icon: "HeartPulse", color: "#14b8a6" },
  { name: "อื่นๆ", type: "EXPENSE", icon: "MoreHorizontal", color: "#64748b" },
] as const;

async function main() {
  const connectionString =
    resolveEnvValue("DIRECT_URL") || resolveEnvValue("DATABASE_URL");

  if (!connectionString) {
    throw new Error(
      "ไม่พบ DIRECT_URL หรือ DATABASE_URL ใน .env.local หรือ .env — กรุณาตั้งค่าก่อนรัน seed"
    );
  }

  const pool = new Pool({ connectionString });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  try {
    for (const cat of DEFAULT_CATEGORIES) {
      const existing = await prisma.category.findFirst({
        where: { userId: null, name: cat.name, type: cat.type },
      });
      if (!existing) {
        await prisma.category.create({
          data: {
            userId: null,
            name: cat.name,
            type: cat.type,
            icon: cat.icon,
            color: cat.color,
            isActive: true,
          },
        });
      }
    }

    console.log("Seed หมวดหมู่เริ่มต้นสำเร็จแล้ว");
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
