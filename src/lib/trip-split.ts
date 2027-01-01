import Decimal from "decimal.js";
import { formatTHB, toMoneyString } from "@/lib/money";

export interface SplitExpenseItem {
  id: string;
  paidBy: string;
  amount: string;
  label?: string;
  /** If omitted or empty, splits equally among all participants */
  splitAmong?: string[];
}

export interface PersonSplitBalance {
  name: string;
  paid: string;
  share: string;
  net: string; // positive = should receive, negative = should pay
}

export interface SettlementTransfer {
  key: string;
  from: string;
  to: string;
  amount: string;
}

export interface TripSplitResult {
  totalSpent: string;
  equalAverage: string;
  balances: PersonSplitBalance[];
  transfers: SettlementTransfer[];
}

/**
 * Parses quick amount input like "80 90 90", "80, 90, 90", or "80+90+90"
 * into an array of positive numeric strings.
 */
export function parseQuickAmounts(input: string): string[] {
  const parts = input
    .trim()
    .split(/[\s,+]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const results: string[] = [];
  for (const part of parts) {
    if (!/^\d+(?:\.\d{1,2})?$/.test(part)) continue;
    const dec = new Decimal(part);
    if (dec.greaterThan(0)) {
      results.push(toMoneyString(dec));
    }
  }
  return results;
}

export function calculateTripSplit(
  participants: string[],
  items: SplitExpenseItem[]
): TripSplitResult {
  const cleanNames = Array.from(
    new Set(participants.map((p) => p.trim()).filter(Boolean))
  );

  if (cleanNames.length === 0) {
    return {
      totalSpent: "0.00",
      equalAverage: "0.00",
      balances: [],
      transfers: [],
    };
  }

  const paidMap = new Map<string, Decimal>();
  const shareMap = new Map<string, Decimal>();
  for (const name of cleanNames) {
    paidMap.set(name, new Decimal(0));
    shareMap.set(name, new Decimal(0));
  }

  let totalDec = new Decimal(0);

  for (const item of items) {
    if (!paidMap.has(item.paidBy)) continue;
    const amt = new Decimal(item.amount);
    if (!amt.isFinite() || amt.lessThanOrEqualTo(0)) continue;

    totalDec = totalDec.plus(amt);
    paidMap.set(item.paidBy, paidMap.get(item.paidBy)!.plus(amt));

    const targets =
      item.splitAmong && item.splitAmong.length > 0
        ? item.splitAmong.filter((n) => shareMap.has(n))
        : cleanNames;

    if (targets.length === 0) continue;
    const eachShare = amt.div(targets.length);
    for (const target of targets) {
      shareMap.set(target, shareMap.get(target)!.plus(eachShare));
    }
  }

  const balances: PersonSplitBalance[] = cleanNames.map((name) => {
    const paid = paidMap.get(name)!;
    const share = shareMap.get(name)!;
    const net = paid.minus(share);
    return {
      name,
      paid: toMoneyString(paid),
      share: toMoneyString(share),
      net: toMoneyString(net),
    };
  });

  // Greedy minimum-transfers settlement
  const debtors: { name: string; amount: Decimal }[] = [];
  const creditors: { name: string; amount: Decimal }[] = [];

  for (const b of balances) {
    const netDec = new Decimal(b.net).toDecimalPlaces(2);
    if (netDec.lessThan(-0.009)) {
      debtors.push({ name: b.name, amount: netDec.abs() });
    } else if (netDec.greaterThan(0.009)) {
      creditors.push({ name: b.name, amount: netDec });
    }
  }

  debtors.sort((a, b) => b.amount.comparedTo(a.amount));
  creditors.sort((a, b) => b.amount.comparedTo(a.amount));

  const transfers: SettlementTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transferAmt = Decimal.min(debtor.amount, creditor.amount).toDecimalPlaces(2);

    if (transferAmt.greaterThan(0)) {
      transfers.push({
        key: `${debtor.name}->${creditor.name}:${transferAmt.toFixed(2)}`,
        from: debtor.name,
        to: creditor.name,
        amount: toMoneyString(transferAmt),
      });
    }

    debtor.amount = debtor.amount.minus(transferAmt);
    creditor.amount = creditor.amount.minus(transferAmt);

    if (debtor.amount.lessThanOrEqualTo(0.009)) i += 1;
    if (creditor.amount.lessThanOrEqualTo(0.009)) j += 1;
  }

  const equalAverage =
    cleanNames.length > 0
      ? toMoneyString(totalDec.div(cleanNames.length))
      : "0.00";

  return {
    totalSpent: toMoneyString(totalDec),
    equalAverage,
    balances,
    transfers,
  };
}

export function formatTripSummaryText(
  tripName: string,
  result: TripSplitResult
): string {
  const title = tripName.trim() || "สรุปหารบิลทริป";
  const lines: string[] = [
    `🧾 ${title}`,
    `ยอดรวมทั้งหมด: ${formatTHB(result.totalSpent)} (เฉลี่ยคนละ ${formatTHB(result.equalAverage)})`,
    "",
    "👤 สรุปรายคน:",
    ...result.balances.map(
      (b) =>
        `• ${b.name}: จ่ายไป ${formatTHB(b.paid)} | ส่วนแบ่ง ${formatTHB(b.share)} (${formatTHB(b.net, { showSign: true })})`
    ),
    "",
  ];

  if (result.transfers.length === 0) {
    lines.push("✅ ยอดลงตัวแล้ว ไม่ต้องโอนเพิ่ม!");
  } else {
    lines.push("💸 สรุปการโอนเงิน:");
    for (const t of result.transfers) {
      lines.push(`• ${t.from} → โอนให้ ${t.to} ${formatTHB(t.amount)}`);
    }
  }

  return lines.join("\n");
}
