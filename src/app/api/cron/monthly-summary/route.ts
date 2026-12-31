import { NextResponse } from "next/server";
import { formatThaiMonthYear, getCurrentMonthYear } from "@/lib/date";
import { getEnv, isMockMode } from "@/lib/env";
import { getAuthRepository } from "@/modules/auth";
import { getDashboardSummary } from "@/modules/finance";
import {
  buildSummaryFlex,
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

  const authRepo = await getAuthRepository();
  const users = await authRepo.listUsers();
  const gateway = getLineGateway();
  let sentCount = 0;

  for (const user of users) {
    if (user.status !== "ACTIVE" || !user.notifyMonthly || !user.lineUserId) continue;
    const monthYear = getCurrentMonthYear(user.billingCycleDay);
    const refKey = `monthly:${monthYear}`;

    if (await hasNotificationBeenSent(user.id, "MONTHLY_SUMMARY", refKey)) {
      continue;
    }

    const summary = await getDashboardSummary(user, monthYear);
    await gateway.pushMessage(user.lineUserId, user.id, [
      buildSummaryFlex(
        "สรุปการเงินประจำเดือน",
        formatThaiMonthYear(monthYear),
        summary
      ),
    ]);
    await recordNotificationLog({
      userId: user.id,
      type: "MONTHLY_SUMMARY",
      referenceKey: refKey,
    });
    sentCount += 1;
  }

  return NextResponse.json({ ok: true, sentCount });
}
