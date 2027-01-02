import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { getPrismaClient } from "@/lib/prisma";
import type { NotesRepository } from "./notes.repository";
import type {
  CreateNoteInput,
  NoteFilter,
  NoteRecord,
  NoteType,
  UpdateNoteInput,
} from "./notes.types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapNote(n: any): NoteRecord {
  return {
    id: n.id,
    userId: n.userId,
    noteType: (n.noteType ?? "GENERAL") as NoteType,
    title: n.title,
    content: n.content,
    tags: Array.isArray(n.tags) ? n.tags : [],
    color: n.color ?? null,
    credentialHost: n.credentialHost ?? null,
    credentialUsername: n.credentialUsername ?? null,
    credentialSecret: decryptSecret(n.credentialSecret),
    remindAt: n.remindAt
      ? n.remindAt instanceof Date
        ? n.remindAt.toISOString()
        : n.remindAt
      : null,
    remindedAt: n.remindedAt
      ? n.remindedAt instanceof Date
        ? n.remindedAt.toISOString()
        : n.remindedAt
      : null,
    isPinned: n.isPinned,
    isArchived: n.isArchived,
    createdAt: n.createdAt instanceof Date ? n.createdAt.toISOString() : n.createdAt,
    updatedAt: n.updatedAt instanceof Date ? n.updatedAt.toISOString() : n.updatedAt,
  };
}

export class PrismaNotesRepository implements NotesRepository {
  private async db() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (await getPrismaClient()) as any;
  }

  async listNotes(userId: string, filter?: NoteFilter): Promise<NoteRecord[]> {
    const db = await this.db();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: Record<string, any> = {
      userId,
      isArchived: filter?.archived ?? false,
    };
    if (filter?.noteType) {
      where.noteType = filter.noteType;
    }
    if (filter?.tag?.trim()) {
      where.tags = { has: filter.tag.trim() };
    }
    if (filter?.q?.trim()) {
      const q = filter.q.trim();
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { content: { contains: q, mode: "insensitive" } },
        { credentialHost: { contains: q, mode: "insensitive" } },
        { credentialUsername: { contains: q, mode: "insensitive" } },
      ];
    }

    const rows = await db.note.findMany({
      where,
      orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
    });
    return rows.map(mapNote);
  }

  async getNoteById(userId: string, id: string): Promise<NoteRecord | null> {
    const db = await this.db();
    const row = await db.note.findFirst({ where: { id, userId } });
    return row ? mapNote(row) : null;
  }

  async listDueReminderNotes(nowIso: string): Promise<NoteRecord[]> {
    const db = await this.db();
    const rows = await db.note.findMany({
      where: {
        isArchived: false,
        remindAt: { lte: new Date(nowIso) },
        remindedAt: null,
      },
      orderBy: { remindAt: "asc" },
    });
    return rows.map(mapNote);
  }

  async createNote(userId: string, input: CreateNoteInput): Promise<NoteRecord> {
    const db = await this.db();
    const row = await db.note.create({
      data: {
        userId,
        noteType: input.noteType ?? "GENERAL",
        title: input.title.trim(),
        content: input.content.trim(),
        tags: (input.tags ?? []).map((t) => t.trim()).filter(Boolean),
        color: input.color ?? null,
        credentialHost: input.credentialHost?.trim() || null,
        credentialUsername: input.credentialUsername?.trim() || null,
        credentialSecret: encryptSecret(input.credentialSecret),
        remindAt: input.remindAt ? new Date(input.remindAt) : null,
        remindedAt: null,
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

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: Record<string, any> = {
      ...(input.noteType !== undefined ? { noteType: input.noteType } : {}),
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.content !== undefined ? { content: input.content.trim() } : {}),
      ...(input.tags !== undefined
        ? { tags: input.tags.map((t) => t.trim()).filter(Boolean) }
        : {}),
      ...(input.color !== undefined ? { color: input.color } : {}),
      ...(input.credentialHost !== undefined
        ? { credentialHost: input.credentialHost?.trim() || null }
        : {}),
      ...(input.credentialUsername !== undefined
        ? { credentialUsername: input.credentialUsername?.trim() || null }
        : {}),
      ...(input.credentialSecret !== undefined
        ? { credentialSecret: encryptSecret(input.credentialSecret) }
        : {}),
      ...(input.isPinned !== undefined ? { isPinned: input.isPinned } : {}),
      ...(input.isArchived !== undefined ? { isArchived: input.isArchived } : {}),
    };

    if (input.remindAt !== undefined) {
      data.remindAt = input.remindAt ? new Date(input.remindAt) : null;
      const existingIso =
        existing.remindAt instanceof Date
          ? existing.remindAt.toISOString()
          : existing.remindAt ?? null;
      if (existingIso !== input.remindAt && input.remindedAt === undefined) {
        data.remindedAt = null;
      }
    }
    if (input.remindedAt !== undefined) {
      data.remindedAt = input.remindedAt ? new Date(input.remindedAt) : null;
    }

    const row = await db.note.update({
      where: { id },
      data,
    });
    return mapNote(row);
  }

  async deleteNote(userId: string, id: string): Promise<boolean> {
    const db = await this.db();
    const res = await db.note.deleteMany({ where: { id, userId } });
    return res.count > 0;
  }
}
