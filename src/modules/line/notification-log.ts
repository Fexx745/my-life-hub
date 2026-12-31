import { randomUUID } from "node:crypto";
import { nowBangkok } from "@/lib/date";
import { isMockMode } from "@/lib/env";
import { getMockStore } from "@/lib/mock-store";
import { getPrismaClient } from "@/lib/prisma";

export async function hasNotificationBeenSent(
  userId: string,
  type: string,
  referenceKey: string
): Promise<boolean> {
  if (isMockMode()) {
    const store = getMockStore();
    return store.notificationLogs.some(
      (log) =>
        log.userId === userId &&
        log.type === type &&
        log.referenceKey === referenceKey
    );
  }

  const db = await getPrismaClient();
  const existing = await db.notificationLog.findFirst({
    where: { userId, type, referenceKey },
  });
  return Boolean(existing);
}

export async function recordNotificationLog(input: {
  userId: string;
  type: string;
  channel?: string;
  referenceKey?: string | null;
}): Promise<void> {
  if (isMockMode()) {
    const store = getMockStore();
    store.notificationLogs.unshift({
      id: `notif-${randomUUID().slice(0, 8)}`,
      userId: input.userId,
      type: input.type,
      channel: input.channel ?? "LINE",
      referenceKey: input.referenceKey ?? null,
      sentAt: nowBangkok().toISOString(),
    });
    return;
  }

  const db = await getPrismaClient();
  await db.notificationLog.create({
    data: {
      userId: input.userId,
      type: input.type,
      channel: input.channel ?? "LINE",
      referenceKey: input.referenceKey ?? null,
    },
  });
}
