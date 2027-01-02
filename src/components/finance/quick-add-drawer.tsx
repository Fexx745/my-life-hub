"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Decimal from "decimal.js";
import { ArrowLeftRight, Calculator, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { formatTHB } from "@/lib/money";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { AmountCalculator } from "@/components/finance/amount-calculator";
import { WalletAvatar } from "@/components/finance/bank-presets";
import { CategoryIcon } from "@/components/finance/category-icon";
import type {
  CategoryRecord,
  TransactionType,
  TransactionWithMeta,
  WalletWithBalance,
} from "@/modules/finance/finance.types";

const quickAddSchema = z.object({
  type: z.enum(["EXPENSE", "INCOME", "TRANSFER"]),
  categoryId: z.string().min(1, "กรุณาเลือกหมวดหมู่"),
  walletId: z.string().optional(),
  toWalletId: z.string().optional(),
  amount: z
    .string()
    .min(1, "กรุณาระบุจำนวนเงิน")
    .refine((v) => !Number.isNaN(Number(v)) && Number(v) > 0, {
      message: "จำนวนเงินต้องมากกว่า 0",
    }),
  transactionDate: z.string().min(1, "กรุณาเลือกวันที่"),
  note: z.string().max(300).optional(),
});

type QuickAddFormValues = z.infer<typeof quickAddSchema>;

function getTodayBangkokDateInput(): string {
  const now = new Date();
  const bangkok = new Date(
    now.toLocaleString("en-US", { timeZone: "Asia/Bangkok" })
  );
  const y = bangkok.getFullYear();
  const m = String(bangkok.getMonth() + 1).padStart(2, "0");
  const d = String(bangkok.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export const FINANCE_UPDATED_EVENT = "lifehub:finance-updated";

export function dispatchFinanceUpdated() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(FINANCE_UPDATED_EVENT));
  }
}

interface QuickAddDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingTransaction?: TransactionWithMeta | null;
  onSaved?: () => void;
}

// Module-level stale-while-revalidate cache so opening the drawer never flickers
let cachedCategories: CategoryRecord[] = [];
let cachedWallets: WalletWithBalance[] = [];

export function QuickAddDrawer({
  open,
  onOpenChange,
  editingTransaction,
  onSaved,
}: QuickAddDrawerProps) {
  const [categories, setCategories] = React.useState<CategoryRecord[]>(
    () => cachedCategories
  );
  const [wallets, setWallets] = React.useState<WalletWithBalance[]>(
    () => cachedWallets
  );
  const [loadingMeta, setLoadingMeta] = React.useState(
    () => cachedCategories.length === 0
  );
  const [showCalculator, setShowCalculator] = React.useState(false);

  const form = useForm<QuickAddFormValues>({
    resolver: zodResolver(quickAddSchema),
    defaultValues: {
      type: "EXPENSE",
      categoryId: "",
      walletId: "",
      toWalletId: "",
      amount: "",
      transactionDate: getTodayBangkokDateInput(),
      note: "",
    },
  });

  const selectedType = form.watch("type");
  const selectedCategoryId = form.watch("categoryId");
  const selectedWalletId = form.watch("walletId");
  const selectedToWalletId = form.watch("toWalletId");
  const enteredAmount = form.watch("amount");

  const sourceWallet = React.useMemo(
    () => wallets.find((w) => w.id === selectedWalletId) ?? null,
    [wallets, selectedWalletId]
  );
  const destWallet = React.useMemo(
    () => wallets.find((w) => w.id === selectedToWalletId) ?? null,
    [wallets, selectedToWalletId]
  );

  // Real-time transfer validation & balance preview
  const transferCheck = React.useMemo(() => {
    if (selectedType !== "TRANSFER") {
      return { valid: true, error: null as string | null, preview: null as null | { srcAfter: string; dstAfter: string } };
    }
    if (!selectedWalletId || !selectedToWalletId) {
      return {
        valid: false,
        error: "กรุณาเลือกทั้งบัญชีต้นทางและบัญชีปลายทาง",
        preview: null,
      };
    }
    if (selectedWalletId === selectedToWalletId) {
      return {
        valid: false,
        error: "บัญชีต้นทางและปลายทางต้องไม่ซ้ำกัน",
        preview: null,
      };
    }
    if (!sourceWallet || !destWallet) {
      return { valid: false, error: "ไม่พบบัญชีที่เลือก", preview: null };
    }

    let availableDec = new Decimal(sourceWallet.currentBalance);
    if (
      editingTransaction &&
      (editingTransaction.type === "TRANSFER" ||
        editingTransaction.type === "EXPENSE") &&
      editingTransaction.walletId === sourceWallet.id
    ) {
      availableDec = availableDec.plus(new Decimal(editingTransaction.amount));
    }

    const amtNum = Number(enteredAmount);
    if (!enteredAmount || Number.isNaN(amtNum) || amtNum <= 0) {
      return { valid: true, error: null, preview: null };
    }

    const amtDec = new Decimal(enteredAmount);
    if (amtDec.greaterThan(availableDec)) {
      const shortage = amtDec.minus(availableDec);
      return {
        valid: false,
        error: `ยอดเงินใน "${sourceWallet.name}" ไม่เพียงพอ (คงเหลือ ${formatTHB(availableDec)}, ขาดอีก ${formatTHB(shortage)})`,
        preview: null,
      };
    }

    return {
      valid: true,
      error: null,
      preview: {
        srcAfter: availableDec.minus(amtDec).toFixed(2),
        dstAfter: new Decimal(destWallet.currentBalance)
          .plus(amtDec)
          .toFixed(2),
      },
    };
  }, [
    selectedType,
    selectedWalletId,
    selectedToWalletId,
    sourceWallet,
    destWallet,
    enteredAmount,
    editingTransaction,
  ]);

  // Preload meta once on mount & silently refresh in background when opened (no flicker)
  React.useEffect(() => {
    let active = true;
    const isInitialEmpty = cachedCategories.length === 0;
    if (open && isInitialEmpty) {
      setLoadingMeta(true);
    }

    fetch("/api/finance/meta", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            categories: CategoryRecord[];
            wallets: WalletWithBalance[];
          } | null
        ) => {
          if (!active || !data) return;
          cachedCategories = data.categories;
          cachedWallets = data.wallets;
          setCategories(data.categories);
          setWallets(data.wallets);

          if (open && !editingTransaction) {
            const firstExp = data.categories.find((c) => c.type === "EXPENSE");
            if (firstExp && !form.getValues("categoryId")) {
              form.setValue("categoryId", firstExp.id);
            }
            if (data.wallets[0] && !form.getValues("walletId")) {
              form.setValue("walletId", data.wallets[0].id);
            }
            if (data.wallets[1] && !form.getValues("toWalletId")) {
              form.setValue("toWalletId", data.wallets[1].id);
            }
          }
        }
      )
      .finally(() => {
        if (active) setLoadingMeta(false);
      });

    return () => {
      active = false;
    };
  }, [open, editingTransaction, form]);

  // Reset form ONLY when drawer opens or editingTransaction changes (never on background meta refresh)
  React.useEffect(() => {
    if (!open) {
      setShowCalculator(false);
      return;
    }
    if (editingTransaction) {
      const datePart = editingTransaction.transactionDate.slice(0, 10);
      form.reset({
        type: editingTransaction.type,
        categoryId: editingTransaction.categoryId,
        walletId: editingTransaction.walletId ?? "",
        toWalletId: editingTransaction.toWalletId ?? "",
        amount: String(Number(editingTransaction.amount)),
        transactionDate: datePart,
        note: editingTransaction.note ?? "",
      });
    } else {
      form.reset({
        type: "EXPENSE",
        categoryId:
          cachedCategories.find((c) => c.type === "EXPENSE")?.id ?? "",
        walletId: cachedWallets[0]?.id ?? "",
        toWalletId: cachedWallets[1]?.id ?? "",
        amount: "",
        transactionDate: getTodayBangkokDateInput(),
        note: "",
      });
    }
  }, [open, editingTransaction, form]);

  const filteredCategories = React.useMemo(() => {
    if (selectedType === "TRANSFER") return categories;
    return categories.filter((c) => c.type === selectedType);
  }, [categories, selectedType]);

  function handleTypeSwitch(nextType: TransactionType) {
    form.setValue("type", nextType);
    const matching =
      nextType === "TRANSFER"
        ? categories[0]
        : categories.find((c) => c.type === nextType);
    if (matching) {
      form.setValue("categoryId", matching.id);
    }
  }

  async function onSubmit(values: QuickAddFormValues) {
    try {
      const isoDate = `${values.transactionDate}T12:00:00+07:00`;
      const payload = {
        type: values.type,
        categoryId: values.categoryId,
        walletId: values.walletId || null,
        toWalletId: values.type === "TRANSFER" ? values.toWalletId || null : null,
        amount: values.amount,
        transactionDate: new Date(isoDate).toISOString(),
        note: values.note || null,
      };

      const url = editingTransaction
        ? `/api/finance/transactions/${editingTransaction.id}`
        : "/api/finance/transactions";
      const method = editingTransaction ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "บันทึกรายการไม่สำเร็จ");
        return;
      }

      toast.success(
        editingTransaction
          ? "แก้ไขรายการเรียบร้อยแล้ว"
          : "บันทึกรายการเรียบร้อยแล้ว"
      );
      dispatchFinanceUpdated();
      onSaved?.();
      onOpenChange(false);
    } catch {
      toast.error("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    }
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-h-[92vh]">
        <div className="mx-auto w-full max-w-md overflow-y-auto pb-8 px-4">
          <DrawerHeader className="px-0">
            <DrawerTitle>
              {editingTransaction ? "แก้ไขรายการ" : "จดรายการด่วน"}
            </DrawerTitle>
            <DrawerDescription>
              เลือกประเภท หมวดหมู่ และกรอกจำนวนเงินเพื่อบันทึกทันที
            </DrawerDescription>
          </DrawerHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Type selector */}
            <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-muted p-1">
              {(
                [
                  { value: "EXPENSE", label: "รายจ่าย" },
                  { value: "INCOME", label: "รายรับ" },
                  { value: "TRANSFER", label: "โอน/กดเงินสด" },
                ] as const
              ).map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => handleTypeSwitch(item.value)}
                  className={cn(
                    "py-2 text-sm font-medium rounded-md transition-colors",
                    selectedType === item.value
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Amount */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="qa-amount">จำนวนเงิน (บาท)</Label>
                <Button
                  type="button"
                  variant={showCalculator ? "secondary" : "ghost"}
                  size="sm"
                  className="h-7 gap-1 text-xs px-2"
                  onClick={() => setShowCalculator((prev) => !prev)}
                >
                  <Calculator className="size-3.5" />
                  {showCalculator ? "ซ่อนเครื่องคิดเลข" : "เครื่องคิดเลข"}
                </Button>
              </div>
              <Input
                id="qa-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                placeholder="0.00"
                className="text-xl font-semibold h-12"
                {...form.register("amount")}
              />
              {form.formState.errors.amount && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.amount.message}
                </p>
              )}
              {showCalculator && (
                <AmountCalculator
                  initialValue={form.getValues("amount")}
                  onApply={(val) => {
                    form.setValue("amount", val, { shouldValidate: true });
                    setShowCalculator(false);
                  }}
                />
              )}
            </div>

            {/* Category grid (hidden on TRANSFER for cleaner UI) */}
            {selectedType !== "TRANSFER" && (
            <div className="space-y-1.5">
              <Label>หมวดหมู่</Label>
              {loadingMeta && categories.length === 0 ? (
                <div className="grid grid-cols-3 gap-2">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <Skeleton key={i} className="h-[68px] w-full rounded-lg" />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {filteredCategories.map((cat) => {
                    const active = selectedCategoryId === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => form.setValue("categoryId", cat.id)}
                        className={cn(
                          "flex flex-col items-center gap-1.5 p-2.5 rounded-lg border text-xs transition-colors",
                          active
                            ? "border-primary bg-primary/10 text-foreground font-medium"
                            : "border-border hover:bg-muted/60 text-muted-foreground"
                        )}
                      >
                        <span
                          className="size-7 rounded-full flex items-center justify-center text-white"
                          style={{ backgroundColor: cat.color }}
                        >
                          <CategoryIcon name={cat.icon} className="size-3.5" />
                        </span>
                        <span className="truncate w-full text-center">
                          {cat.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              {form.formState.errors.categoryId && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.categoryId.message}
                </p>
              )}
            </div>
            )}

            {/* Wallet & Date */}
            {selectedType === "TRANSFER" ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs text-muted-foreground">
                    โอนระหว่างบัญชี / กดเงินสดจาก ATM
                  </Label>
                  <div className="flex items-center gap-1.5">
                    {selectedWalletId && selectedToWalletId && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-[11px] gap-1"
                        onClick={() => {
                          const prevSrc = form.getValues("walletId");
                          const prevDst = form.getValues("toWalletId");
                          form.setValue("walletId", prevDst ?? "");
                          form.setValue("toWalletId", prevSrc ?? "");
                        }}
                      >
                        <ArrowLeftRight className="size-3" />
                        สลับ
                      </Button>
                    )}
                    {wallets.some((w) => w.isSavings) &&
                      wallets.some((w) => !w.isSavings) && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-6 px-2 text-[11px] border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10"
                          onClick={() => {
                            const spendW = wallets.find(
                              (w) =>
                                !w.isSavings && !w.name.includes("เงินสด")
                            ) ?? wallets.find((w) => !w.isSavings);
                            const savW = wallets.find((w) => w.isSavings);
                            if (spendW) form.setValue("walletId", spendW.id);
                            if (savW) form.setValue("toWalletId", savW.id);
                            if (!form.getValues("note")) {
                              form.setValue("note", "โอนเข้าเงินเก็บ");
                            }
                          }}
                        >
                          โอนเก็บเงิน
                        </Button>
                      )}
                    {wallets.some((w) => w.name.includes("เงินสด")) && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-6 px-2 text-[11px]"
                        onClick={() => {
                          const cashW = wallets.find((w) =>
                            w.name.includes("เงินสด")
                          );
                          const bankW = wallets.find(
                            (w) => !w.name.includes("เงินสด")
                          );
                          if (bankW) form.setValue("walletId", bankW.id);
                          if (cashW) form.setValue("toWalletId", cashW.id);
                          if (!form.getValues("note")) {
                            form.setValue("note", "กดเงินสด (ATM)");
                          }
                        }}
                      >
                        กดเงินสด (ATM)
                      </Button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>จากบัญชี (ต้นทาง)</Label>
                    <Select
                      value={selectedWalletId || "NONE"}
                      onValueChange={(val) =>
                        form.setValue(
                          "walletId",
                          !val || val === "NONE" ? "" : val
                        )
                      }
                    >
                      <SelectTrigger className="w-full h-9">
                        <SelectValue>
                          {sourceWallet ? (
                            <span className="inline-flex items-center gap-1.5 truncate">
                              <WalletAvatar
                                name={sourceWallet.name}
                                color={sourceWallet.color}
                                logoUrl={sourceWallet.logoUrl}
                                size="sm"
                              />
                              <span className="truncate">{sourceWallet.name}</span>
                            </span>
                          ) : (
                            "ไม่ระบุ"
                          )}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="NONE">ไม่ระบุ</SelectItem>
                        {wallets.map((w) => (
                          <SelectItem key={w.id} value={w.id}>
                            <span className="inline-flex items-center gap-2 py-0.5 min-w-0">
                              <WalletAvatar
                                name={w.name}
                                color={w.color}
                                logoUrl={w.logoUrl}
                                size="sm"
                              />
                              <span className="flex flex-col leading-tight min-w-0">
                                <span className="truncate flex items-center gap-1">
                                  {w.name}
                                  {w.isSavings && (
                                    <span className="text-[10px] px-1 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                      เงินเก็บ
                                    </span>
                                  )}
                                </span>
                                <span className="text-[11px] text-muted-foreground tabular-nums">
                                  {formatTHB(w.currentBalance, { decimals: 0 })}
                                </span>
                              </span>
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {sourceWallet && (
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground px-0.5">
                        <span>
                          คงเหลือ{" "}
                          <strong className="text-foreground tabular-nums">
                            {formatTHB(sourceWallet.currentBalance)}
                          </strong>
                        </span>
                        {Number(sourceWallet.currentBalance) > 0 && (
                          <button
                            type="button"
                            className="text-primary hover:underline font-medium"
                            onClick={() =>
                              form.setValue(
                                "amount",
                                String(Number(sourceWallet.currentBalance)),
                                { shouldValidate: true }
                              )
                            }
                          >
                            โอนหมด
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label>ไปยังบัญชี (ปลายทาง)</Label>
                    <Select
                      value={selectedToWalletId || "NONE"}
                      onValueChange={(val) =>
                        form.setValue(
                          "toWalletId",
                          !val || val === "NONE" ? "" : val
                        )
                      }
                    >
                      <SelectTrigger className="w-full h-9">
                        <SelectValue>
                          {destWallet ? (
                            <span className="inline-flex items-center gap-1.5 truncate">
                              <WalletAvatar
                                name={destWallet.name}
                                color={destWallet.color}
                                logoUrl={destWallet.logoUrl}
                                size="sm"
                              />
                              <span className="truncate">{destWallet.name}</span>
                            </span>
                          ) : (
                            "ไม่ระบุ"
                          )}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="NONE">ไม่ระบุ</SelectItem>
                        {wallets.map((w) => (
                          <SelectItem key={w.id} value={w.id}>
                            <span className="inline-flex items-center gap-2 py-0.5 min-w-0">
                              <WalletAvatar
                                name={w.name}
                                color={w.color}
                                logoUrl={w.logoUrl}
                                size="sm"
                              />
                              <span className="flex flex-col leading-tight min-w-0">
                                <span className="truncate flex items-center gap-1">
                                  {w.name}
                                  {w.isSavings && (
                                    <span className="text-[10px] px-1 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                      เงินเก็บ
                                    </span>
                                  )}
                                </span>
                                <span className="text-[11px] text-muted-foreground tabular-nums">
                                  {formatTHB(w.currentBalance, { decimals: 0 })}
                                </span>
                              </span>
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {destWallet && (
                      <div className="text-[11px] text-muted-foreground px-0.5">
                        คงเหลือ{" "}
                        <strong className="text-foreground tabular-nums">
                          {formatTHB(destWallet.currentBalance)}
                        </strong>
                      </div>
                    )}
                  </div>
                </div>

                {transferCheck.error && (
                  <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    {transferCheck.error}
                  </div>
                )}

                {transferCheck.preview && sourceWallet && destWallet && (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-xs space-y-1">
                    <div className="font-medium text-emerald-700 dark:text-emerald-300">
                      พรีวิวยอดหลังโอน:
                    </div>
                    <div className="flex items-center justify-between text-muted-foreground">
                      <span className="truncate">{sourceWallet.name}</span>
                      <span className="tabular-nums">
                        {formatTHB(sourceWallet.currentBalance, { decimals: 0 })} →{" "}
                        <strong className="text-foreground">
                          {formatTHB(transferCheck.preview.srcAfter)}
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-muted-foreground">
                      <span className="truncate">{destWallet.name}</span>
                      <span className="tabular-nums">
                        {formatTHB(destWallet.currentBalance, { decimals: 0 })} →{" "}
                        <strong className="text-emerald-600 dark:text-emerald-400">
                          {formatTHB(transferCheck.preview.dstAfter)}
                        </strong>
                      </span>
                    </div>
                  </div>
                )}

                {sourceWallet &&
                  destWallet &&
                  sourceWallet.id !== destWallet.id &&
                  sourceWallet.isSavings !== destWallet.isSavings && (
                    <div
                      className={cn(
                        "rounded-lg border px-3 py-2 text-xs",
                        destWallet.isSavings
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                      )}
                    >
                      {destWallet.isSavings
                        ? "ระบบจะบันทึกยอดนี้เป็น \"ฝากเงินเก็บ\" ในหน้าเงินเก็บประจำเดือนให้อัตโนมัติ"
                        : "ระบบจะบันทึกยอดนี้เป็น \"ถอนเงินเก็บ\" ในหน้าเงินเก็บประจำเดือนให้อัตโนมัติ"}
                    </div>
                  )}

                <div className="space-y-1.5">
                  <Label htmlFor="qa-date">วันที่</Label>
                  <Input
                    id="qa-date"
                    type="date"
                    {...form.register("transactionDate")}
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>บัญชี / กระเป๋าเงิน</Label>
                  <Select
                    value={selectedWalletId || "NONE"}
                    onValueChange={(val) =>
                      form.setValue(
                        "walletId",
                        !val || val === "NONE" ? "" : val
                      )
                    }
                  >
                    <SelectTrigger className="w-full h-9">
                      <SelectValue>
                        {sourceWallet ? (
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <WalletAvatar
                              name={sourceWallet.name}
                              color={sourceWallet.color}
                              logoUrl={sourceWallet.logoUrl}
                              size="sm"
                            />
                            <span className="truncate">{sourceWallet.name}</span>
                          </span>
                        ) : (
                          "ไม่ระบุ"
                        )}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE">ไม่ระบุ</SelectItem>
                      {wallets.map((w) => (
                        <SelectItem key={w.id} value={w.id}>
                          <span className="inline-flex items-center gap-2 py-0.5 min-w-0">
                            <WalletAvatar
                              name={w.name}
                              color={w.color}
                              logoUrl={w.logoUrl}
                              size="sm"
                            />
                            <span className="flex flex-col leading-tight min-w-0">
                              <span className="truncate flex items-center gap-1">
                                {w.name}
                                {w.isSavings && (
                                  <span className="text-[10px] px-1 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                    เงินเก็บ
                                  </span>
                                )}
                              </span>
                              <span className="text-[11px] text-muted-foreground tabular-nums">
                                {formatTHB(w.currentBalance, { decimals: 0 })}
                              </span>
                            </span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="qa-date">วันที่</Label>
                  <Input
                    id="qa-date"
                    type="date"
                    {...form.register("transactionDate")}
                  />
                </div>
              </div>
            )}

            {/* Note */}
            <div className="space-y-1.5">
              <Label htmlFor="qa-note">หมายเหตุ (ไม่บังคับ)</Label>
              <Textarea
                id="qa-note"
                rows={2}
                placeholder="เช่น กะเพราหมูกรอบ + ชาเย็น"
                {...form.register("note")}
              />
            </div>

            <Button
              type="submit"
              className="w-full h-11"
              disabled={form.formState.isSubmitting || !transferCheck.valid}
            >
              {form.formState.isSubmitting && (
                <Loader2 className="size-4 mr-2 animate-spin" />
              )}
              {editingTransaction ? "บันทึกการแก้ไข" : "บันทึกรายการ"}
            </Button>
          </form>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
