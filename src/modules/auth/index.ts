import { isMockMode } from "@/lib/env";
import { MockAuthRepository } from "./auth.mock";
import type { AuthRepository } from "./auth.repository";

let mockInstance: AuthRepository | null = null;
let prismaInstance: AuthRepository | null = null;

export async function getAuthRepository(): Promise<AuthRepository> {
  if (isMockMode()) {
    if (!mockInstance) {
      mockInstance = new MockAuthRepository();
    }
    return mockInstance;
  }

  if (!prismaInstance) {
    const { PrismaAuthRepository } = await import("./auth.prisma");
    prismaInstance = new PrismaAuthRepository();
  }
  return prismaInstance;
}

export * from "./auth.types";
export * from "./session";
