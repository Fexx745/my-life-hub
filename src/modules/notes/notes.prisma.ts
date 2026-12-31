import { getPrismaClient } from "@/lib/prisma";
import type { NotesRepository } from "./notes.repository";
import type {
  CreateNoteInput,
  NoteFilter,
  NoteRecord,
  UpdateNoteInput,
} from "./notes.types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapNote(n: any): NoteRecord {
  return {
    id: n.id,
    userId: n.userId,
    title: n.title,
    content: n.content,
    tags: Array.isArray(n.tags) ? n.tags : [],
    color: n.color ?? null,
    isPinned: n.isPinned,
    isArchived: n.isArchived,
    createdAt: n.createdAt instanceof Date ? n.createdAt.toISOString() : n.createdAt,
    updatedAt: n.updatedAt instanceof Date ? n.updatedAt.toISOString() : n.updatedAt,
  };
}

export class PrismaNotesRepository implements NotesRepository {
  private async db() {
    return getPrismaClient();
  }

  async listNotes(userId: string, filter?: NoteFilter): Promise<NoteRecord[]> {
    const db = await this.db();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: Record<string, any> = {
      userId,
      isArchived: filter?.archived ?? false,
    };
    if (filter?.tag?.trim()) {
      where.tags = { has: filter.tag.trim() };
    }
    if (filter?.q?.trim()) {
      where.OR = [
        { title: { contains: filter.q.trim(), mode: "insensitive" } },
        { content: { contains: filter.q.trim(), mode: "insensitive" } },
      ];
    }

    const rows = await db.note.findMany({
      where,
      orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
    });
    return rows.map(mapNote);
  }

  async createNote(userId: string, input: CreateNoteInput): Promise<NoteRecord> {
    const db = await this.db();
    const row = await db.note.create({
      data: {
        userId,
        title: input.title.trim(),
        content: input.content.trim(),
        tags: (input.tags ?? []).map((t) => t.trim()).filter(Boolean),
        color: input.color ?? null,
        isPinned: input.isPinned ?? false,
      },
    });
    return mapNote(row);
  }

  async updateNote(
    userId: string,
    id: string,
    input: UpdateNoteInput
  ): Promise<NoteRecord | null> {
    const db = await this.db();
    const existing = await db.note.findFirst({ where: { id, userId } });
    if (!existing) return null;

    const row = await db.note.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.content !== undefined ? { content: input.content.trim() } : {}),
        ...(input.tags !== undefined
          ? { tags: input.tags.map((t) => t.trim()).filter(Boolean) }
          : {}),
        ...(input.color !== undefined ? { color: input.color } : {}),
        ...(input.isPinned !== undefined ? { isPinned: input.isPinned } : {}),
        ...(input.isArchived !== undefined ? { isArchived: input.isArchived } : {}),
      },
    });
    return mapNote(row);
  }

  async deleteNote(userId: string, id: string): Promise<boolean> {
    const db = await this.db();
    const res = await db.note.deleteMany({ where: { id, userId } });
    return res.count > 0;
  }
}
