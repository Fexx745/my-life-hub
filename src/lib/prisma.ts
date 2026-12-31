import { PrismaClient } from "@prisma/client";
import { getEnv, isMockMode } from "@/lib/env";

// Lazy Prisma Client loader — never instantiates or connects when USE_MOCK=true.
// Uses @prisma/adapter-pg with Neon pooled DATABASE_URL when USE_MOCK=false.

declare global {
  var __lifeHubPrisma: PrismaClient | undefined;
}

export async function getPrismaClient(): Promise<PrismaClient> {
  if (isMockMode()) {
    throw new Error(
      "getPrismaClient() ไม่ควรถูกเรียกเมื่อ USE_MOCK=true — กรุณาใช้ Repository Factory แทน"
    );
  }

  const env = getEnv();
  const connectionString = env.databaseUrl?.trim();
  if (!connectionString) {
    throw new Error("จำเป็นต้องตั้งค่า DATABASE_URL เพื่อเชื่อมต่อฐานข้อมูล");
  }

  if (globalThis.__lifeHubPrisma) {
    return globalThis.__lifeHubPrisma;
  }

  const { PrismaPg } = await import("@prisma/adapter-pg");
  const adapter = new PrismaPg({ connectionString });
  const client = new PrismaClient({ adapter });

  if (process.env.NODE_ENV !== "production") {
    globalThis.__lifeHubPrisma = client;
  }

  return client;
}
