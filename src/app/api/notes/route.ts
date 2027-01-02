import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/modules/auth";
import { getNotesRepository, type NoteType } from "@/modules/notes";

const createNoteSchema = z.object({
  noteType: z.enum(["GENERAL", "CREDENTIAL", "REMINDER"]).default("GENERAL"),
  title: z.string().trim().min(1, "กรุณาระบุหัวข้อโน้ต").max(150),
  content: z.string().max(5000).default(""),
  tags: z.array(z.string().trim().min(1)).max(10).optional(),
  color: z.string().nullable().optional(),
  credentialHost: z.string().max(500).nullable().optional(),
  credentialUsername: z.string().max(255).nullable().optional(),
  credentialSecret: z.string().max(2000).nullable().optional(),
  remindAt: z.string().datetime().nullable().optional(),
  isPinned: z.boolean().optional(),
});

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") || undefined;
  const tag = searchParams.get("tag") || undefined;
  const archived = searchParams.get("archived") === "true";
  const noteTypeParam = searchParams.get("noteType") as NoteType | null;
  const noteType =
    noteTypeParam && ["GENERAL", "CREDENTIAL", "REMINDER"].includes(noteTypeParam)
      ? noteTypeParam
      : undefined;

  const repo = await getNotesRepository();
  const notes = await repo.listNotes(user.id, { q, tag, noteType, archived });
  return NextResponse.json({ notes });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createNoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลโน้ตไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const repo = await getNotesRepository();
  const note = await repo.createNote(user.id, parsed.data);
  return NextResponse.json({ note }, { status: 201 });
}
