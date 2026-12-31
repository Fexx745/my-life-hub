import { isMockMode } from "@/lib/env";
import { MockFinanceRepository } from "./finance.mock";
import type { FinanceRepository } from "./finance.repository";

let mockInstance: FinanceRepository | null = null;
let prismaInstance: FinanceRepository | null = null;

export async function getFinanceRepository(): Promise<FinanceRepository> {
  if (isMockMode()) {
    if (!mockInstance) {
      mockInstance = new MockFinanceRepository();
    }
    return mockInstance;
  }

  if (!prismaInstance) {
    const { PrismaFinanceRepository } = await import("./finance.prisma");
    prismaInstance = new PrismaFinanceRepository();
  }
  return prismaInstance;
}

export * from "./finance.types";
export * from "./finance.service";
