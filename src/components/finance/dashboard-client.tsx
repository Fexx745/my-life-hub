"use client";

import * as React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  RotateCcw,
  TrendingUp,
  TrendingDown,
  Wallet,
  Percent,
  AlertTriangle,
  CalendarClock,
  Plus,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import Decimal from "decimal.js";
import {
  formatThaiDate,
  formatThaiMonthYear,
  getCurrentMonthYear,
  getPreviousMonthYear,
  toBangkok,
} from "@/lib/date";
import { calcPercent, formatTHB, sumMoney, toDecimal, toMoneyString } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useSession } from "@/components/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { WalletAvatar } from "@/components/finance/bank-presets";
import { CategoryIcon } from "@/components/finance/category-icon";
import { FINANCE_UPDATED_EVENT } from "@/components/finance/quick-add-drawer";
import type {
  CategoryRecord,
  DashboardSummary,
} from "@/modules/finance/finance.types";

function getNextMonthYear(monthYear: string): string {
  const [y, m] = monthYear.split("-").map(Number);
  if (m === 12) return `${y + 1}-01`;
  return `${y}-${String(m + 1).padStart(2, "0")}`;
}

const dailyChartConfig: ChartConfig = {
  expense: { label: "รายจ่ายรายวัน", color: "#f97316" },
};

const sixMonthChartConfig: ChartConfig = {
  income: { label: "รายรับ", color: "#10b981" },
  expense: { label: "รายจ่าย", color: "#f43f5e" },
};

export function DashboardClient() {
  const { user, isMockMode, refreshSession } = useSession();
  const [monthYear, setMonthYear] = React.useState(() =>
    getCurrentMonthYear(user?.billingCycleDay ?? 1)
  );
  const [summary, setSummary] = React.useState<DashboardSummary | null>(null);
  const [categories, setCategories] = React.useState<CategoryRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [selectedCategoryId, setSelectedCategoryId] = React.useState<
    string | null
  >(null);
  const [selectedDate, setSelectedDate] = React.useState<string | null>(null);
  const [deductSavings, setDeductSavings] = React.useState(true);
  const [deductUnpaidSubs, setDeductUnpaidSubs] = React.useState(true);
  const [excludeSavingsWallets, setExcludeSavingsWallets] =
    React.useState(true);

  React.useEffect(() => {
    try {
      const savedDeductSavings = window.localStorage.getItem(
        "mlh_dash_deduct_savings"
      );
      if (savedDeductSavings !== null) {
        setDeductSavings(savedDeductSavings === "true");
      }
      const savedDeductSubs = window.localStorage.getItem(
        "mlh_dash_deduct_unpaid_subs"
      );
      if (savedDeductSubs !== null) {
        setDeductUnpaidSubs(savedDeductSubs === "true");
      }
      const savedExcludeSavingsWallets = window.localStorage.getItem(
        "mlh_dash_exclude_savings_wallets"
      );
      if (savedExcludeSavingsWallets !== null) {
        setExcludeSavingsWallets(savedExcludeSavingsWallets === "true");
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  function toggleDeductSavings() {
    setDeductSavings((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("mlh_dash_deduct_savings", String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  function toggleExcludeSavingsWallets() {
    setExcludeSavingsWallets((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          "mlh_dash_exclude_savings_wallets",
          String(next)
        );
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  function toggleDeductUnpaidSubs() {
    setDeductUnpaidSubs((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          "mlh_dash_deduct_unpaid_subs",
          String(next)
        );
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  // Budget dialog state
  const [budgetDialogOpen, setBudgetDialogOpen] = React.useState(false);
  const [budgetCategoryId, setBudgetCategoryId] = React.useState("");
  const [budgetAmount, setBudgetAmount] = React.useState("");
  const [savingBudget, setSavingBudget] = React.useState(false);

  const fetchDashboard = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/finance/dashboard?monthYear=${monthYear}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as DashboardSummary;
        setSummary(data);
      }
    } finally {
      setLoading(false);
    }
  }, [monthYear]);

  React.useEffect(() => {
    fetch("/api/finance/meta")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { categories: CategoryRecord[] } | null) => {
        if (data) {
          const expCats = data.categories.filter((c) => c.type === "EXPENSE");
          setCategories(expCats);
          if (expCats[0]) setBudgetCategoryId(expCats[0].id);
        }
      });
  }, []);

  React.useEffect(() => {
    setSelectedCategoryId(null);
    setSelectedDate(null);
    fetchDashboard();
  }, [fetchDashboard]);

  React.useEffect(() => {
    const handler = () => fetchDashboard();
    window.addEventListener(FINANCE_UPDATED_EVENT, handler);
    return () => window.removeEventListener(FINANCE_UPDATED_EVENT, handler);
  }, [fetchDashboard]);

  async function handleResetMock() {
    const res = await fetch("/api/dev/reset-mock", { method: "POST" });
    if (res.ok) {
      await refreshSession();
      await fetchDashboard();
      toast.success("รีเซ็ตข้อมูล Mock กลับเป็นค่าเริ่มต้นแล้ว");
    }
  }

  async function handleSaveBudget(e: React.FormEvent) {
    e.preventDefault();
    if (!budgetCategoryId || !budgetAmount || Number(budgetAmount) <= 0) {
      toast.error("กรุณาเลือกหมวดหมู่และระบุงบประมาณที่มากกว่า 0");
      return;
    }
    setSavingBudget(true);
    try {
      const res = await fetch("/api/finance/budgets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryId: budgetCategoryId,
          monthYear,
          limitAmount: budgetAmount,
        }),
      });
      if (!res.ok) {
        toast.error("บันทึกงบประมาณไม่สำเร็จ");
        return;
      }
      toast.success("บันทึกงบประมาณเรียบร้อยแล้ว");
      setBudgetDialogOpen(false);
      setBudgetAmount("");
      fetchDashboard();
    } finally {
      setSavingBudget(false);
    }
  }

  const donutChartConfig = React.useMemo<ChartConfig>(() => {
    const cfg: ChartConfig = {};
    for (const slice of summary?.categoryBreakdown ?? []) {
      cfg[slice.categoryId] = { label: slice.name, color: slice.color };
    }
    return cfg;
  }, [summary]);

  const filteredCategoryTransactions = React.useMemo(() => {
    if (!selectedCategoryId || !summary) return [];
    return summary.cycleTransactions.filter(
      (tx) => tx.type === "EXPENSE" && tx.categoryId === selectedCategoryId
    );
  }, [selectedCategoryId, summary]);

  const selectedCategoryName = React.useMemo(() => {
    if (!selectedCategoryId || !summary) return null;
    return (
      summary.categoryBreakdown.find((c) => c.categoryId === selectedCategoryId)
        ?.name ?? null
    );
  }, [selectedCategoryId, summary]);

  const budgetView = React.useMemo(() => {
    if (!summary) return null;
    const insight = summary.dailyBudgetInsight;
    const hasSavings = Number(insight.monthSaved) > 0;
    const hasUnpaidSubs = Number(insight.unpaidSubscriptionsTotal) > 0;

    const savingsWallets = (summary.wallets ?? []).filter((w) => w.isSavings);
    const spendingWallets = (summary.wallets ?? []).filter((w) => !w.isSavings);
    const hasSavingsWallets = savingsWallets.length > 0;
    const spendingWalletsTotalDec = sumMoney(
      spendingWallets.map((w) => w.currentBalance)
    );
    const savingsWalletsTotalDec = sumMoney(
      savingsWallets.map((w) => w.currentBalance)
    );

    const useSpendingWalletsBase =
      hasSavingsWallets &&
      excludeSavingsWallets &&
      insight.cycleStatus === "current";

    const baseBalanceDec = useSpendingWalletsBase
      ? spendingWalletsTotalDec
      : toDecimal(summary.netBalance);

    const appliedSavings =
      !useSpendingWalletsBase && hasSavings && deductSavings
        ? toDecimal(insight.monthSaved)
        : new Decimal(0);
    const appliedUnpaidSubs =
      hasUnpaidSubs && deductUnpaidSubs
        ? toDecimal(insight.unpaidSubscriptionsTotal)
        : new Decimal(0);

    const activeBalanceDec = baseBalanceDec
      .minus(appliedSavings)
      .minus(appliedUnpaidSubs);
    const todaySpentDec = toDecimal(insight.todaySpent);
    const numerator =
      insight.cycleStatus === "current"
        ? activeBalanceDec.plus(todaySpentDec)
        : activeBalanceDec;

    const activeTodayBudgetDec =
      insight.remainingDays > 0 && numerator.greaterThan(0)
        ? numerator.div(insight.remainingDays)
        : new Decimal(0);
    const activeTodayRemainingDec = activeTodayBudgetDec.minus(todaySpentDec);

    return {
      insight,
      hasSavings,
      hasUnpaidSubs,
      hasSavingsWallets,
      useSpendingWalletsBase,
      savingsWalletsTotalStr: toMoneyString(savingsWalletsTotalDec),
      activeBalanceStr: toMoneyString(activeBalanceDec),
      activeTodayBudgetStr: toMoneyString(activeTodayBudgetDec),
      activeTodayRemainingStr: toMoneyString(activeTodayRemainingDec),
      dailyLimitNum: Number(toMoneyString(activeTodayBudgetDec)),
      isOverToday: activeTodayRemainingDec.lessThan(0),
      isDeficit: activeBalanceDec.lessThanOrEqualTo(0),
    };
  }, [summary, deductSavings, deductUnpaidSubs, excludeSavingsWallets]);

  const selectedDayDetails = React.useMemo(() => {
    if (!selectedDate || !summary) return null;
    const dayExpenses = summary.cycleTransactions
      .filter(
        (tx) =>
          tx.type === "EXPENSE" &&
          toBangkok(tx.transactionDate).format("YYYY-MM-DD") === selectedDate
      )
      .sort((a, b) => toDecimal(b.amount).comparedTo(toDecimal(a.amount)));

    const totalDec = sumMoney(dayExpenses.map((tx) => tx.amount));

    const byCatMap = new Map<
      string,
      { name: string; color: string; icon: string; amount: Decimal }
    >();
    for (const tx of dayExpenses) {
      const existing = byCatMap.get(tx.categoryId);
      if (existing) {
        existing.amount = existing.amount.plus(toDecimal(tx.amount));
      } else {
        byCatMap.set(tx.categoryId, {
          name: tx.categoryName,
          color: tx.categoryColor,
          icon: tx.categoryIcon,
          amount: toDecimal(tx.amount),
        });
      }
    }

    const categories = Array.from(byCatMap.entries())
      .map(([categoryId, info]) => ({
        categoryId,
        name: info.name,
        color: info.color,
        icon: info.icon,
        amountStr: toMoneyString(info.amount),
        percent: calcPercent(info.amount, totalDec),
      }))
      .sort((a, b) => toDecimal(b.amountStr).comparedTo(toDecimal(a.amountStr)));

    return {
      dateLabel: formatThaiDate(`${selectedDate}T12:00:00+07:00`),
      totalStr: toMoneyString(totalDec),
      categories,
      transactions: dayExpenses,
    };
  }, [selectedDate, summary]);

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">ภาพรวมการเงิน</h1>
          <p className="text-sm text-muted-foreground">
            สวัสดีคุณ {user?.displayName} • รอบบิลวันที่{" "}
            {user?.billingCycleDay ?? 1}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1">
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              aria-label="เดือนก่อนหน้า"
              onClick={() => setMonthYear(getPreviousMonthYear(monthYear))}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <span className="px-2 text-sm font-medium min-w-28 text-center">
              {formatThaiMonthYear(monthYear)}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              aria-label="เดือนถัดไป"
              onClick={() => setMonthYear(getNextMonthYear(monthYear))}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>

          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => {
              window.location.href = `/api/finance/export?monthYear=${monthYear}`;
            }}
          >
            <Download className="size-4" />
            Export CSV
          </Button>

          {isMockMode && (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={handleResetMock}
            >
              <RotateCcw className="size-4" />
              รีเซ็ต Mock
            </Button>
          )}
        </div>
      </div>

      {loading || !summary ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                <CardDescription>รายรับรวม</CardDescription>
                <TrendingUp className="size-4 text-emerald-500" />
              </CardHeader>
              <CardContent>
                <div className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {formatTHB(summary.totalIncome)}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                <CardDescription>รายจ่ายรวม</CardDescription>
                <TrendingDown className="size-4 text-rose-500" />
              </CardHeader>
              <CardContent>
                <div className="text-xl sm:text-2xl font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                  {formatTHB(summary.totalExpense)}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                <CardDescription>คงเหลือสุทธิ</CardDescription>
                <Wallet className="size-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-xl sm:text-2xl font-bold tabular-nums">
                  {formatTHB(summary.netBalance, { showSign: true })}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                <CardDescription>รายจ่ายเทียบเดือนก่อน</CardDescription>
                <Percent className="size-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div
                  className={cn(
                    "text-xl sm:text-2xl font-bold tabular-nums",
                    summary.expenseChangePercent !== null &&
                      summary.expenseChangePercent > 0
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-emerald-600 dark:text-emerald-400"
                  )}
                >
                  {summary.expenseChangePercent === null
                    ? "—"
                    : `${summary.expenseChangePercent > 0 ? "+" : ""}${summary.expenseChangePercent}%`}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Daily Remaining Allowance Card */}
          {budgetView && (() => {
            const {
              insight,
              hasSavings,
              hasUnpaidSubs,
              hasSavingsWallets,
              useSpendingWalletsBase,
              savingsWalletsTotalStr,
              activeBalanceStr,
              activeTodayBudgetStr,
              activeTodayRemainingStr,
              isOverToday,
              isDeficit,
            } = budgetView;

            const deductionParts: string[] = [];
            if (useSpendingWalletsBase) {
              deductionParts.push(
                `ไม่รวมบัญชีเงินเก็บ ${formatTHB(savingsWalletsTotalStr, { decimals: 0 })}`
              );
            } else if (hasSavings && deductSavings) {
              deductionParts.push(
                `หักเงินเก็บ ${formatTHB(insight.monthSaved, { decimals: 0 })}`
              );
            }
            if (hasUnpaidSubs && deductUnpaidSubs) {
              deductionParts.push(
                `กันค่ารายเดือนค้างจ่าย ${formatTHB(insight.unpaidSubscriptionsTotal, { decimals: 0 })} (${insight.unpaidSubscriptionsCount} รายการ)`
              );
            }

            return (
              <Card className="border-primary/25 bg-primary/[0.03]">
                <CardContent className="p-4 sm:p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <CalendarClock className="size-4 text-primary" />
                        <span className="text-sm font-semibold">
                          งบใช้จ่ายเฉลี่ยต่อวันที่เหลือ
                        </span>
                        <Badge variant="secondary" className="text-[11px]">
                          {insight.cycleStatus === "past"
                            ? `จบรอบบิลแล้ว (${insight.totalCycleDays} วัน)`
                            : `เหลือ ${insight.remainingDays} / ${insight.totalCycleDays} วัน`}
                        </Badge>
                      </div>

                      {insight.cycleStatus === "past" ? (
                        <p className="text-xs text-muted-foreground">
                          รอบบิลนี้จบลงแล้ว — เฉลี่ยใช้จ่ายจริงวันละ{" "}
                          <strong className="text-foreground">
                            {formatTHB(insight.actualDailySpend)}
                          </strong>
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {useSpendingWalletsBase
                            ? "จากเงินพร้อมใช้ "
                            : "จากยอดคงเหลือ "}
                          <strong className="text-foreground">
                            {formatTHB(activeBalanceStr)}
                          </strong>
                          {deductionParts.length > 0 && (
                            <span> ({deductionParts.join(" • ")})</span>
                          )}
                          {" • "}
                          เฉลี่ยที่ผ่านมา{" "}
                          <strong className="text-foreground">
                            {formatTHB(insight.actualDailySpend)}/วัน
                          </strong>
                          {hasUnpaidSubs && (
                            <>
                              {" • "}
                              <a
                                href="/subscriptions"
                                className="text-primary hover:underline font-medium"
                              >
                                ปิดยอดค่ารายเดือน →
                              </a>
                            </>
                          )}
                        </p>
                      )}
                    </div>

                    {(hasSavingsWallets || hasSavings || hasUnpaidSubs) &&
                      insight.cycleStatus !== "past" && (
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {hasSavingsWallets &&
                            insight.cycleStatus === "current" && (
                              <button
                                type="button"
                                onClick={toggleExcludeSavingsWallets}
                                className={cn(
                                  "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                                  excludeSavingsWallets
                                    ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                    : "border-border bg-background/60 text-muted-foreground hover:text-foreground"
                                )}
                              >
                                {excludeSavingsWallets ? "✓ " : ""}ไม่รวมเงินเก็บ
                              </button>
                            )}
                          {!useSpendingWalletsBase && hasSavings && (
                            <button
                              type="button"
                              onClick={toggleDeductSavings}
                              className={cn(
                                "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                                deductSavings
                                  ? "border-primary/50 bg-primary/15 text-primary"
                                  : "border-border bg-background/60 text-muted-foreground hover:text-foreground"
                              )}
                            >
                              {deductSavings ? "✓ " : ""}หักเงินเก็บ
                            </button>
                          )}
                          {hasUnpaidSubs && (
                            <button
                              type="button"
                              onClick={toggleDeductUnpaidSubs}
                              className={cn(
                                "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                                deductUnpaidSubs
                                  ? "border-primary/50 bg-primary/15 text-primary"
                                  : "border-border bg-background/60 text-muted-foreground hover:text-foreground"
                              )}
                            >
                              {deductUnpaidSubs ? "✓ " : ""}กันค่ารายเดือน
                            </button>
                          )}
                        </div>
                      )}
                  </div>

                  {insight.cycleStatus !== "past" && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                      <div className="rounded-lg border border-border bg-background/80 p-3">
                        <div className="text-[11px] text-muted-foreground">
                          งบต่อวัน ({insight.cycleStatus === "current" ? "วันนี้" : "เฉลี่ย"})
                        </div>
                        <div
                          className={cn(
                            "text-xl font-bold tabular-nums mt-0.5",
                            isDeficit
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-foreground"
                          )}
                        >
                          {formatTHB(activeTodayBudgetStr)}
                          <span className="text-xs font-normal text-muted-foreground ml-1">
                            / วัน
                          </span>
                        </div>
                      </div>

                      <div className="rounded-lg border border-border bg-background/80 p-3">
                        <div className="text-[11px] text-muted-foreground">
                          วันนี้ใช้ไปแล้ว
                        </div>
                        <div className="text-xl font-bold tabular-nums text-rose-600 dark:text-rose-400 mt-0.5">
                          {formatTHB(insight.todaySpent)}
                        </div>
                      </div>

                      <div
                        className={cn(
                          "rounded-lg border p-3",
                          isOverToday
                            ? "border-rose-500/40 bg-rose-500/10"
                            : "border-emerald-500/40 bg-emerald-500/10"
                        )}
                      >
                        <div className="text-[11px] text-muted-foreground">
                          {isOverToday ? "วันนี้ใช้เกินงบ" : "วันนี้ใช้ได้อีก"}
                        </div>
                        <div
                          className={cn(
                            "text-xl font-bold tabular-nums mt-0.5",
                            isOverToday
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-emerald-600 dark:text-emerald-400"
                          )}
                        >
                          {formatTHB(activeTodayRemainingStr)}
                        </div>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })()}

          {/* Wallets Balance Strip */}
          {summary.wallets && summary.wallets.length > 0 && (() => {
            const savingsWallets = summary.wallets.filter((w) => w.isSavings);
            const spendingWallets = summary.wallets.filter((w) => !w.isSavings);
            const hasSavingsWallets = savingsWallets.length > 0;
            const spendingTotal = sumMoney(
              spendingWallets.map((w) => w.currentBalance)
            );
            const savingsTotal = sumMoney(
              savingsWallets.map((w) => w.currentBalance)
            );

            return (
              <Card>
                <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                  <div>
                    <CardTitle className="text-base">
                      ยอดคงเหลือแยกตามบัญชี / กระเป๋าเงิน
                    </CardTitle>
                    <CardDescription>
                      {hasSavingsWallets ? (
                        <>
                          พร้อมใช้{" "}
                          <strong className="text-foreground">
                            {formatTHB(spendingTotal)}
                          </strong>
                          {" • "}
                          เงินเก็บ{" "}
                          <strong className="text-emerald-600 dark:text-emerald-400">
                            {formatTHB(savingsTotal)}
                          </strong>
                          {" • "}
                          รวมทั้งหมด{" "}
                          <strong className="text-foreground">
                            {formatTHB(summary.totalWalletBalance)}
                          </strong>
                        </>
                      ) : (
                        <>
                          ยอดรวมทุกบัญชี{" "}
                          <strong className="text-foreground">
                            {formatTHB(summary.totalWalletBalance)}
                          </strong>
                        </>
                      )}
                    </CardDescription>
                  </div>
                  <a
                    href="/settings/wallets"
                    className="text-xs text-primary hover:underline"
                  >
                    จัดการบัญชี
                  </a>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                    {summary.wallets.map((w) => (
                      <div
                        key={w.id}
                        className={cn(
                          "flex items-center gap-2.5 rounded-lg border p-2.5",
                          w.isSavings
                            ? "border-emerald-500/30 bg-emerald-500/[0.04]"
                            : "border-border bg-muted/20"
                        )}
                      >
                        <WalletAvatar
                          name={w.name}
                          color={w.color}
                          logoUrl={w.logoUrl}
                          size="md"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="text-xs text-muted-foreground truncate">
                              {w.name}
                            </span>
                            {w.isSavings && (
                              <Badge
                                variant="secondary"
                                className="text-[9px] px-1 py-0 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0"
                              >
                                เงินเก็บ
                              </Badge>
                            )}
                          </div>
                          <div
                            className={cn(
                              "text-sm font-bold tabular-nums",
                              Number(w.currentBalance) < 0
                                ? "text-rose-600 dark:text-rose-400"
                                : w.isSavings
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-foreground"
                            )}
                          >
                            {formatTHB(w.currentBalance)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })()}

          {/* Donut Chart + Budgets */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Donut Chart */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">สัดส่วนรายจ่ายตามหมวดหมู่</CardTitle>
                <CardDescription>
                  คลิกที่หมวดหมู่เพื่อดูรายการย่อยของหมวดนั้น
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {summary.categoryBreakdown.length === 0 ? (
                  <div className="py-10 text-center text-sm text-muted-foreground">
                    ยังไม่มีรายจ่ายในรอบบิลนี้
                  </div>
                ) : (
                  <>
                    <ChartContainer
                      config={donutChartConfig}
                      className="mx-auto aspect-square max-h-[240px]"
                    >
                      <PieChart>
                        <ChartTooltip content={<ChartTooltipContent />} />
                        <Pie
                          data={summary.categoryBreakdown}
                          dataKey="amount"
                          nameKey="name"
                          innerRadius={58}
                          outerRadius={92}
                          paddingAngle={2}
                          onClick={(entry) => {
                            const catId = (
                              entry as unknown as { categoryId?: string }
                            )?.categoryId;
                            if (catId) {
                              setSelectedCategoryId((prev) =>
                                prev === catId ? null : catId
                              );
                            }
                          }}
                          className="cursor-pointer"
                        >
                          {summary.categoryBreakdown.map((slice) => (
                            <Cell
                              key={slice.categoryId}
                              fill={slice.color}
                              opacity={
                                selectedCategoryId &&
                                selectedCategoryId !== slice.categoryId
                                  ? 0.35
                                  : 1
                              }
                            />
                          ))}
                        </Pie>
                      </PieChart>
                    </ChartContainer>

                    <div className="grid grid-cols-2 gap-2">
                      {summary.categoryBreakdown.map((slice) => (
                        <button
                          key={slice.categoryId}
                          type="button"
                          onClick={() =>
                            setSelectedCategoryId((prev) =>
                              prev === slice.categoryId
                                ? null
                                : slice.categoryId
                            )
                          }
                          className={cn(
                            "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors",
                            selectedCategoryId === slice.categoryId
                              ? "border-primary bg-primary/10"
                              : "border-border hover:bg-muted/50"
                          )}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="size-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: slice.color }}
                            />
                            <span className="truncate font-medium">
                              {slice.name}
                            </span>
                          </div>
                          <span className="text-muted-foreground tabular-nums shrink-0">
                            {slice.percent}%
                          </span>
                        </button>
                      ))}
                    </div>

                    {selectedCategoryId && (
                      <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold">
                            รายการในหมวด: {selectedCategoryName} (
                            {filteredCategoryTransactions.length})
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-6"
                            onClick={() => setSelectedCategoryId(null)}
                          >
                            <X className="size-3.5" />
                          </Button>
                        </div>
                        <div className="space-y-1.5 max-h-40 overflow-y-auto">
                          {filteredCategoryTransactions.map((tx) => (
                            <div
                              key={tx.id}
                              className="flex items-center justify-between text-xs py-1 border-b border-border/50 last:border-0"
                            >
                              <div className="min-w-0">
                                <span className="font-medium">
                                  {tx.note || tx.categoryName}
                                </span>
                                <span className="text-muted-foreground ml-2">
                                  {formatThaiDate(tx.transactionDate)}
                                </span>
                              </div>
                              <span className="font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                                {formatTHB(tx.amount)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>

            {/* Budgets */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle className="text-base">งบประมาณรายหมวด</CardTitle>
                  <CardDescription>
                    แจ้งเตือนสีเหลืองเมื่อถึง 80% และสีแดงเมื่อเกิน 100%
                  </CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1"
                  onClick={() => setBudgetDialogOpen(true)}
                >
                  <Plus className="size-3.5" />
                  ตั้งงบ
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                {summary.budgets.length === 0 ? (
                  <div className="py-10 text-center text-sm text-muted-foreground">
                    ยังไม่ได้ตั้งงบประมาณสำหรับเดือนนี้
                  </div>
                ) : (
                  summary.budgets.map((b) => {
                    const barColor =
                      b.status === "exceeded100"
                        ? "bg-rose-500"
                        : b.status === "warning80"
                          ? "bg-amber-500"
                          : "bg-emerald-500";

                    return (
                      <div key={b.id} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <div className="flex items-center gap-2">
                            <span
                              className="size-6 rounded-full flex items-center justify-center text-white"
                              style={{ backgroundColor: b.categoryColor }}
                            >
                              <CategoryIcon
                                name={b.categoryIcon}
                                className="size-3"
                              />
                            </span>
                            <span className="font-medium">{b.categoryName}</span>
                            {b.status === "exceeded100" && (
                              <Badge variant="destructive" className="text-[10px] gap-1">
                                <AlertTriangle className="size-3" />
                                เกินงบ
                              </Badge>
                            )}
                            {b.status === "warning80" && (
                              <Badge
                                variant="secondary"
                                className="text-[10px] bg-amber-500/15 text-amber-700 dark:text-amber-300"
                              >
                                ใกล้เต็มงบ
                              </Badge>
                            )}
                          </div>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {formatTHB(b.spentAmount, { decimals: 0 })} /{" "}
                            {formatTHB(b.limitAmount, { decimals: 0 })} ({b.percent}%)
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className={cn("h-full rounded-full transition-all", barColor)}
                            style={{ width: `${Math.min(b.percent, 100)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </div>

          {/* Daily Expense + 6-Month Comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {(() => {
              const dailyLimit = budgetView?.dailyLimitNum ?? 0;

              return (
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">รายจ่ายรายวันในรอบบิล</CardTitle>
                    <CardDescription>
                      คลิกที่แท่งกราฟเพื่อดูว่าวันนั้นหมดไปกับอะไรเยอะ
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <span className="size-2.5 rounded-xs bg-emerald-500" />
                      ไม่เกินงบ/วัน
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="size-2.5 rounded-xs bg-rose-500" />
                      เกินงบ/วัน
                    </span>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <ChartContainer config={dailyChartConfig} className="h-[220px] w-full">
                  <BarChart data={summary.dailyExpenses}>
                    <CartesianGrid vertical={false} />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={6}
                    />
                    <YAxis tickLine={false} axisLine={false} width={45} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    {dailyLimit > 0 && (
                      <ReferenceLine
                        y={dailyLimit}
                        stroke="#f43f5e"
                        strokeDasharray="4 4"
                        strokeOpacity={0.7}
                      />
                    )}
                    <Bar
                      dataKey="expense"
                      radius={[4, 4, 0, 0]}
                      className="cursor-pointer"
                      onClick={(entry) => {
                        const dateStr = (
                          entry as unknown as { date?: string }
                        )?.date;
                        if (dateStr) {
                          setSelectedDate((prev) =>
                            prev === dateStr ? null : dateStr
                          );
                        }
                      }}
                    >
                      {summary.dailyExpenses.map((pt) => {
                        const isOverDailyLimit =
                          dailyLimit > 0 && pt.expense > dailyLimit;
                        const fillColor =
                          selectedDate === pt.date
                            ? "#6366f1"
                            : isOverDailyLimit
                              ? "#f43f5e"
                              : "#10b981";
                        return (
                          <Cell
                            key={pt.date}
                            fill={fillColor}
                            opacity={
                              selectedDate && selectedDate !== pt.date ? 0.35 : 1
                            }
                          />
                        );
                      })}
                    </Bar>
                  </BarChart>
                </ChartContainer>

                {selectedDayDetails && (
                  <div className="rounded-lg border border-border bg-muted/20 p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold">
                          รายจ่ายวันที่ {selectedDayDetails.dateLabel}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          รวมทั้งหมด{" "}
                          <span className="font-semibold text-rose-600 dark:text-rose-400">
                            {formatTHB(selectedDayDetails.totalStr)}
                          </span>{" "}
                          ({selectedDayDetails.transactions.length} รายการ)
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        aria-label="ปิดรายละเอียดวัน"
                        onClick={() => setSelectedDate(null)}
                      >
                        <X className="size-3.5" />
                      </Button>
                    </div>

                    {selectedDayDetails.transactions.length === 0 ? (
                      <div className="text-xs text-muted-foreground py-2">
                        ไม่มีรายจ่ายในวันนี้
                      </div>
                    ) : (
                      <>
                        {/* Category breakdown for selected day */}
                        <div className="space-y-2">
                          <div className="text-[11px] font-medium text-muted-foreground">
                            หมดไปกับหมวดไหนเยอะสุด
                          </div>
                          {selectedDayDetails.categories.map((cat) => (
                            <div key={cat.categoryId} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span
                                    className="size-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: cat.color }}
                                  />
                                  <span className="font-medium truncate">
                                    {cat.name}
                                  </span>
                                </div>
                                <span className="tabular-nums text-muted-foreground shrink-0">
                                  {formatTHB(cat.amountStr)} ({cat.percent}%)
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${Math.min(cat.percent, 100)}%`,
                                    backgroundColor: cat.color,
                                  }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Itemized expenses for selected day */}
                        <div className="space-y-1.5 pt-2 border-t border-border/60 max-h-48 overflow-y-auto">
                          <div className="text-[11px] font-medium text-muted-foreground">
                            รายการทั้งหมด (เรียงจากสูงสุด)
                          </div>
                          {selectedDayDetails.transactions.map((tx) => (
                            <div
                              key={tx.id}
                              className="flex items-center justify-between gap-2 text-xs py-1"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="size-5 rounded-full flex items-center justify-center text-white shrink-0"
                                  style={{ backgroundColor: tx.categoryColor }}
                                >
                                  <CategoryIcon
                                    name={tx.categoryIcon}
                                    className="size-3"
                                  />
                                </span>
                                <span className="truncate">
                                  {tx.note || tx.categoryName}
                                </span>
                              </div>
                              <span className="font-semibold tabular-nums text-rose-600 dark:text-rose-400 shrink-0">
                                {formatTHB(tx.amount)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
              );
            })()}

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  เปรียบเทียบรายรับ vs รายจ่าย (6 เดือนล่าสุด)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ChartContainer
                  config={sixMonthChartConfig}
                  className="h-[220px] w-full"
                >
                  <BarChart data={summary.sixMonthComparison}>
                    <CartesianGrid vertical={false} />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={6}
                    />
                    <YAxis tickLine={false} axisLine={false} width={48} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Bar
                      dataKey="income"
                      fill="var(--color-income)"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="expense"
                      fill="var(--color-expense)"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ChartContainer>
              </CardContent>
            </Card>
          </div>

          {/* Top 5 Highest Expenses */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Top 5 รายการจ่ายสูงสุดในรอบบิล</CardTitle>
            </CardHeader>
            <CardContent>
              {summary.topExpenses.length === 0 ? (
                <div className="py-6 text-center text-sm text-muted-foreground">
                  ยังไม่มีรายการจ่ายในรอบบิลนี้
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {summary.topExpenses.map((tx, idx) => (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between py-2.5 gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-xs font-bold text-muted-foreground w-4">
                          #{idx + 1}
                        </span>
                        <div
                          className="size-8 rounded-full flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: tx.categoryColor }}
                        >
                          <CategoryIcon
                            name={tx.categoryIcon}
                            className="size-3.5"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">
                            {tx.note || tx.categoryName}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {tx.categoryName} • {formatThaiDate(tx.transactionDate)}
                          </div>
                        </div>
                      </div>
                      <span className="text-sm font-semibold tabular-nums text-rose-600 dark:text-rose-400 shrink-0">
                        {formatTHB(tx.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* Upsert Budget Dialog */}
      <Dialog open={budgetDialogOpen} onOpenChange={setBudgetDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>ตั้งงบประมาณรายเดือน</DialogTitle>
            <DialogDescription>
              กำหนดวงเงินรายจ่ายสำหรับเดือน {formatThaiMonthYear(monthYear)}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveBudget} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="budget-cat">หมวดหมู่รายจ่าย</Label>
              <select
                id="budget-cat"
                className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm"
                value={budgetCategoryId}
                onChange={(e) => setBudgetCategoryId(e.target.value)}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="budget-limit">วงเงินงบประมาณ (บาท)</Label>
              <Input
                id="budget-limit"
                type="number"
                inputMode="decimal"
                placeholder="เช่น 5000"
                value={budgetAmount}
                onChange={(e) => setBudgetAmount(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={savingBudget}>
              บันทึกงบประมาณ
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
