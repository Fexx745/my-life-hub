import { NextResponse } from "next/server";
import { nowBangkok } from "@/lib/date";
import { getEnv, isMockMode } from "@/lib/env";
import { getAuthRepository } from "@/modules/auth";
import { getFinanceRepository } from "@/modules/finance";
import {
  buildSubscriptionReminderFlex,
  getLineGateway,
  hasNotificationBeenSent,
  recordNotificationLog,
} from "@/modules/line";

function isAuthorizedCron(request: Request): boolean {
  if (isMockMode()) return true;
  const env = getEnv();
  const auth = request.headers.get("authorization") ?? "";
  return auth === `Bearer ${env.cronSecret}`;
}

export async function POST(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const today = nowBangkok().startOf("day");
  const currentMonth = today.format("YYYY-MM");

  const authRepo = await getAuthRepository();
  const financeRepo = await getFinanceRepository();
  const users = await authRepo.listUsers();
  const gateway = getLineGateway();
  let sentCount = 0;

  for (const user of users) {
    if (user.status !== "ACTIVE" || !user.lineUserId) continue;
    const subs = await financeRepo.listSubscriptions(user.id);

    for (const sub of subs) {
      if (!sub.isActive) continue;

      const thisMonthDay = Math.min(sub.dueDay, today.daysInMonth());
      let nextDate = today.date(thisMonthDay);
      if (nextDate.isBefore(today, "day")) {
        const nextMonth = today.add(1, "month");
        nextDate = nextMonth.date(Math.min(sub.dueDay, nextMonth.daysInMonth()));
      }
      const daysLeft = nextDate.diff(today, "day");
      if (daysLeft > 3) continue;

      const refKey = `sub:${sub.id}:${currentMonth}`;
      if (
        await hasNotificationBeenSent(
          user.id,
          "SUBSCRIPTION_REMINDER",
          refKey
        )
      ) {
        continue;
      }

      await gateway.pushMessage(user.lineUserId, user.id, [
        buildSubscriptionReminderFlex(sub.name, sub.amount, sub.dueDay, daysLeft),
      ]);
      await recordNotificationLog({
        userId: user.id,
        type: "SUBSCRIPTION_REMINDER",
        referenceKey: refKey,
      });
      await financeRepo.updateSubscription(user.id, sub.id, {
        lastNotifiedMonth: currentMonth,
      });
      sentCount += 1;
    }
  }

  return NextResponse.json({ ok: true, sentCount });
}
