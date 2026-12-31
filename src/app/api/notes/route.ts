import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/modules/auth";
import { getNotesRepository } from "@/modules/notes";

const createNoteSchema = z.object({
  title: z.string().trim().min(1, "กรุณาระบุหัวข้อโน้ต").max(150),
  content: z.string().max(5000).default(""),
  tags: z.array(z.string().trim().min(1)).max(10).optional(),
  color: z.string().nullable().optional(),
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

  const repo = await getNotesRepository();
  const notes = await repo.listNotes(user.id, { q, tag, archived });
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
