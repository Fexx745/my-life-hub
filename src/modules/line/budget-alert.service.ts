import { getBillingCycleRange, getCurrentMonthYear } from "@/lib/date";
import { calcPercent, sumMoney, toMoneyString } from "@/lib/money";
import type { UserRecord } from "@/modules/auth/auth.types";
import { getFinanceRepository } from "@/modules/finance";
import { buildBudgetAlertFlex } from "./flex-builders";
import { getLineGateway } from "./index";
import {
  hasNotificationBeenSent,
  recordNotificationLog,
} from "./notification-log";

export async function checkAndSendBudgetAlert(
  user: UserRecord,
  categoryId: string
): Promise<void> {
  if (!user.notifyBudgetAlert || !user.lineUserId) return;

  const monthYear = getCurrentMonthYear(user.billingCycleDay);
  const { start, end } = getBillingCycleRange(monthYear, user.billingCycleDay);

  const financeRepo = await getFinanceRepository();
  const [budgets, transactions, categories] = await Promise.all([
    financeRepo.listBudgets(user.id, monthYear),
    financeRepo.listTransactions(user.id, {
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      categoryId,
      type: "EXPENSE",
    }),
    financeRepo.listCategories(user.id),
  ]);

  const budget = budgets.find((b) => b.categoryId === categoryId);
  if (!budget) return;

  const spentDec = sumMoney(transactions.map((t) => t.amount));
  const percent = calcPercent(spentDec, budget.limitAmount);
  const categoryName =
    categories.find((c) => c.id === categoryId)?.name ?? "หมวดหมู่";

  const gateway = getLineGateway();

  if (percent >= 100 && !budget.alerted100At) {
    const refKey = `${budget.id}:${monthYear}:100`;
    if (!(await hasNotificationBeenSent(user.id, "BUDGET_ALERT_100", refKey))) {
      await gateway.pushMessage(user.lineUserId, user.id, [
        buildBudgetAlertFlex(
          categoryName,
          toMoneyString(spentDec),
          budget.limitAmount,
          percent
        ),
      ]);
      await financeRepo.markBudgetAlerted(user.id, budget.id, 100);
      await recordNotificationLog({
        userId: user.id,
        type: "BUDGET_ALERT_100",
        referenceKey: refKey,
      });
    }
  } else if (percent >= 80 && !budget.alerted80At) {
    const refKey = `${budget.id}:${monthYear}:80`;
    if (!(await hasNotificationBeenSent(user.id, "BUDGET_ALERT_80", refKey))) {
      await gateway.pushMessage(user.lineUserId, user.id, [
        buildBudgetAlertFlex(
          categoryName,
          toMoneyString(spentDec),
          budget.limitAmount,
          percent
        ),
      ]);
      await financeRepo.markBudgetAlerted(user.id, budget.id, 80);
      await recordNotificationLog({
        userId: user.id,
        type: "BUDGET_ALERT_80",
        referenceKey: refKey,
      });
    }
  }
}
