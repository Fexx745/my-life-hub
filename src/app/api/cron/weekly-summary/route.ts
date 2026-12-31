import { NextResponse } from "next/server";
import { nowBangkok } from "@/lib/date";
import { getEnv, isMockMode } from "@/lib/env";
import { subMoney, sumMoney, toMoneyString } from "@/lib/money";
import { getAuthRepository } from "@/modules/auth";
import { getFinanceRepository } from "@/modules/finance";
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

  const now = nowBangkok();
  const start = now.subtract(6, "day").startOf("day");
  const end = now.endOf("day");
  const refKey = `weekly:${now.format("YYYY-MM-DD")}`;

  const authRepo = await getAuthRepository();
  const financeRepo = await getFinanceRepository();
  const users = await authRepo.listUsers();
  const gateway = getLineGateway();
  let sentCount = 0;

  for (const user of users) {
    if (user.status !== "ACTIVE" || !user.notifyWeekly || !user.lineUserId) continue;
    if (await hasNotificationBeenSent(user.id, "WEEKLY_SUMMARY", refKey)) {
      continue;
    }

    const txs = await financeRepo.listTransactions(user.id, {
      startDate: start.toISOString(),
      endDate: end.toISOString(),
    });
    const inc = sumMoney(
      txs.filter((t) => t.type === "INCOME").map((t) => t.amount)
    );
    const exp = sumMoney(
      txs.filter((t) => t.type === "EXPENSE").map((t) => t.amount)
    );
    const net = subMoney(inc, exp);

    await gateway.pushMessage(user.lineUserId, user.id, [
      buildSummaryFlex("สรุปการเงิน 7 วันล่าสุด", "รายสัปดาห์", {
        totalIncome: toMoneyString(inc),
        totalExpense: toMoneyString(exp),
        netBalance: toMoneyString(net),
      }),
    ]);
    await recordNotificationLog({
      userId: user.id,
      type: "WEEKLY_SUMMARY",
      referenceKey: refKey,
    });
    sentCount += 1;
  }

  return NextResponse.json({ ok: true, sentCount });
}
