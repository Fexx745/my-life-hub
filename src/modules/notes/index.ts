import { isMockMode } from "@/lib/env";
import { MockNotesRepository } from "./notes.mock";
import type { NotesRepository } from "./notes.repository";

let mockInstance: NotesRepository | null = null;
let prismaInstance: NotesRepository | null = null;

export async function getNotesRepository(): Promise<NotesRepository> {
  if (isMockMode()) {
    if (!mockInstance) {
      mockInstance = new MockNotesRepository();
    }
    return mockInstance;
  }

  if (!prismaInstance) {
    const { PrismaNotesRepository } = await import("./notes.prisma");
    prismaInstance = new PrismaNotesRepository();
  }
  return prismaInstance;
}

export * from "./notes.types";
