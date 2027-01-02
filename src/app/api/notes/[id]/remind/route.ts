import { NextResponse } from "next/server";
import { formatThaiDate, nowBangkok, toBangkok } from "@/lib/date";
import { getSessionUser } from "@/modules/auth";
import {
  buildNoteReminderFlex,
  getLineGateway,
  recordNotificationLog,
} from "@/modules/line";
import { getNotesRepository } from "@/modules/notes";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  if (!user.lineUserId) {
    return NextResponse.json(
      {
        error:
          "บัญชีนี้ยังไม่ได้เชื่อมกับ LINE (เข้าสู่ระบบผ่าน LINE LIFF ก่อนจึงจะรับแจ้งเตือนได้)",
      },
      { status: 400 }
    );
  }

  const { id } = await context.params;
  const notesRepo = await getNotesRepository();
  const note = await notesRepo.getNoteById(user.id, id);
  if (!note) {
    return NextResponse.json({ error: "ไม่พบโน้ต" }, { status: 404 });
  }

  const remindLabel = note.remindAt
    ? `${formatThaiDate(note.remindAt)} • ${toBangkok(note.remindAt).format("HH:mm")} น.`
    : `${formatThaiDate(nowBangkok())} • ${nowBangkok().format("HH:mm")} น.`;

  const gateway = getLineGateway();
  await gateway.pushMessage(user.lineUserId, user.id, [
    buildNoteReminderFlex(note.title, note.content, remindLabel),
  ]);

  const nowIso = nowBangkok().toISOString();
  await recordNotificationLog({
    userId: user.id,
    type: "NOTE_REMINDER_MANUAL",
    referenceKey: `note:${note.id}:${nowIso}`,
  });

  if (note.remindAt && !note.remindedAt) {
    await notesRepo.updateNote(user.id, note.id, { remindedAt: nowIso });
  }

  return NextResponse.json({ ok: true });
}
