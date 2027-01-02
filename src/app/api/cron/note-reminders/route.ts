import { NextResponse } from "next/server";
import { formatThaiDate, nowBangkok, toBangkok } from "@/lib/date";
import { getEnv, isMockMode } from "@/lib/env";
import { getAuthRepository } from "@/modules/auth";
import {
  buildNoteReminderFlex,
  getLineGateway,
  hasNotificationBeenSent,
  recordNotificationLog,
} from "@/modules/line";
import { getNotesRepository } from "@/modules/notes";

function isAuthorizedCron(request: Request): boolean {
  if (isMockMode()) return true;
  const env = getEnv();
  const auth = request.headers.get("authorization") ?? "";
  return auth === `Bearer ${env.cronSecret}`;
}

async function handleNoteReminders(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const nowIso = nowBangkok().toISOString();
  const notesRepo = await getNotesRepository();
  const authRepo = await getAuthRepository();
  const gateway = getLineGateway();

  const dueNotes = await notesRepo.listDueReminderNotes(nowIso);
  let sentCount = 0;

  for (const note of dueNotes) {
    const user = await authRepo.findUserById(note.userId);
    if (!user || user.status !== "ACTIVE" || !user.lineUserId) continue;

    const refKey = `note:${note.id}:${note.remindAt ?? nowIso}`;
    if (await hasNotificationBeenSent(user.id, "NOTE_REMINDER", refKey)) {
      await notesRepo.updateNote(user.id, note.id, { remindedAt: nowIso });
      continue;
    }

    const remindLabel = note.remindAt
      ? `${formatThaiDate(note.remindAt)} • ${toBangkok(note.remindAt).format("HH:mm")} น.`
      : formatThaiDate(nowBangkok());

    await gateway.pushMessage(user.lineUserId, user.id, [
      buildNoteReminderFlex(note.title, note.content, remindLabel),
    ]);
    await recordNotificationLog({
      userId: user.id,
      type: "NOTE_REMINDER",
      referenceKey: refKey,
    });
    await notesRepo.updateNote(user.id, note.id, { remindedAt: nowIso });
    sentCount += 1;
  }

  return NextResponse.json({ ok: true, checked: dueNotes.length, sentCount });
}

export async function GET(request: Request) {
  return handleNoteReminders(request);
}

export async function POST(request: Request) {
  return handleNoteReminders(request);
}
