import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/modules/auth";
import { getNotesRepository } from "@/modules/notes";

const updateNoteSchema = z.object({
  noteType: z.enum(["GENERAL", "CREDENTIAL", "REMINDER"]).optional(),
  title: z.string().trim().min(1).max(150).optional(),
  content: z.string().max(5000).optional(),
  tags: z.array(z.string().trim().min(1)).max(10).optional(),
  color: z.string().nullable().optional(),
  credentialHost: z.string().max(500).nullable().optional(),
  credentialUsername: z.string().max(255).nullable().optional(),
  credentialSecret: z.string().max(2000).nullable().optional(),
  remindAt: z.string().datetime().nullable().optional(),
  isPinned: z.boolean().optional(),
  isArchived: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = updateNoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const repo = await getNotesRepository();
  const note = await repo.updateNote(user.id, id, parsed.data);
  if (!note) {
    return NextResponse.json(
      { error: "ไม่พบโน้ตที่ต้องการแก้ไข" },
      { status: 404 }
    );
  }

  return NextResponse.json({ note });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const { id } = await context.params;
  const repo = await getNotesRepository();
  const ok = await repo.deleteNote(user.id, id);
  if (!ok) {
    return NextResponse.json({ error: "ไม่พบโน้ตที่ต้องการลบ" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
