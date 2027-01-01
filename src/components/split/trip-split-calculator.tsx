"use client";

import * as React from "react";
import {
  Users,
  UserPlus,
  Plus,
  X,
  Copy,
  RotateCcw,
  ArrowRight,
  CheckCircle2,
  SlidersHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import { formatTHB, sumMoney } from "@/lib/money";
import {
  calculateTripSplit,
  formatTripSummaryText,
  parseQuickAmounts,
  type SplitExpenseItem,
} from "@/lib/trip-split";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const STORAGE_KEY = "lifehub_trip_split_v1";

interface SavedState {
  tripName: string;
  participants: string[];
  items: SplitExpenseItem[];
  settledKeys: string[];
}

export function TripSplitCalculator() {
  const [tripName, setTripName] = React.useState("ทริปต่างจังหวัด");
  const [participants, setParticipants] = React.useState<string[]>([]);
  const [items, setItems] = React.useState<SplitExpenseItem[]>([]);
  const [settledKeys, setSettledKeys] = React.useState<string[]>([]);
  const [hydrated, setHydrated] = React.useState(false);

  // Inputs
  const [newPersonName, setNewPersonName] = React.useState("");
  const [quickInputs, setQuickInputs] = React.useState<Record<string, string>>(
    {}
  );

  // Optional custom-split bill form
  const [showCustomBill, setShowCustomBill] = React.useState(false);
  const [customTitle, setCustomTitle] = React.useState("");
  const [customAmount, setCustomAmount] = React.useState("");
  const [customPaidBy, setCustomPaidBy] = React.useState("");
  const [customSplitAmong, setCustomSplitAmong] = React.useState<string[]>([]);

  // Load from localStorage once on mount
  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedState>;
        if (typeof parsed.tripName === "string") setTripName(parsed.tripName);
        if (Array.isArray(parsed.participants))
          setParticipants(parsed.participants);
        if (Array.isArray(parsed.items)) setItems(parsed.items);
        if (Array.isArray(parsed.settledKeys))
          setSettledKeys(parsed.settledKeys);
      }
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  // Save to localStorage on changes
  React.useEffect(() => {
    if (!hydrated) return;
    try {
      const state: SavedState = { tripName, participants, items, settledKeys };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [hydrated, tripName, participants, items, settledKeys]);

  // Sync defaults for custom bill
  React.useEffect(() => {
    if (participants.length > 0 && !participants.includes(customPaidBy)) {
      setCustomPaidBy(participants[0]);
    }
    setCustomSplitAmong((prev) => {
      const valid = prev.filter((n) => participants.includes(n));
      return valid.length > 0 ? valid : participants;
    });
  }, [participants, customPaidBy]);

  const result = React.useMemo(
    () => calculateTripSplit(participants, items),
    [participants, items]
  );

  function handleAddPerson(e: React.FormEvent) {
    e.preventDefault();
    const names = newPersonName
      .split(/[,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.length === 0) return;

    const added: string[] = [];
    setParticipants((prev) => {
      const next = [...prev];
      for (const n of names) {
        if (!next.includes(n)) {
          next.push(n);
          added.push(n);
        }
      }
      return next;
    });

    if (added.length === 0) {
      toast.info("มีชื่อนี้อยู่ในทริปแล้ว");
    }
    setNewPersonName("");
  }

  function handleRemovePerson(name: string) {
    setParticipants((prev) => prev.filter((p) => p !== name));
    setItems((prev) => prev.filter((item) => item.paidBy !== name));
  }

  function handleAddQuickAmounts(personName: string) {
    const raw = quickInputs[personName] ?? "";
    const parsedAmounts = parseQuickAmounts(raw);
    if (parsedAmounts.length === 0) {
      toast.error('กรุณากรอกตัวเลข เช่น "80 90 90"');
      return;
    }

    const newItems: SplitExpenseItem[] = parsedAmounts.map((amt, idx) => ({
      id: `sp-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      paidBy: personName,
      amount: amt,
    }));

    setItems((prev) => [...prev, ...newItems]);
    setQuickInputs((prev) => ({ ...prev, [personName]: "" }));
  }

  function handleRemoveItem(id: string) {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }

  function handleAddCustomBill(e: React.FormEvent) {
    e.preventDefault();
    if (!customPaidBy) {
      toast.error("กรุณาเลือกคนจ่าย");
      return;
    }
    if (!customAmount || Number(customAmount) <= 0) {
      toast.error("กรุณาระบุจำนวนเงินที่มากกว่า 0");
      return;
    }
    if (customSplitAmong.length === 0) {
      toast.error("กรุณาเลือกผู้ร่วมหารอย่างน้อย 1 คน");
      return;
    }

    setItems((prev) => [
      ...prev,
      {
        id: `sp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        paidBy: customPaidBy,
        amount: customAmount,
        label: customTitle.trim() || undefined,
        splitAmong:
          customSplitAmong.length === participants.length
            ? undefined
            : [...customSplitAmong],
      },
    ]);
    setCustomTitle("");
    setCustomAmount("");
    toast.success("เพิ่มบิลหารเฉพาะกลุ่มแล้ว");
  }

  function toggleSettled(key: string) {
    setSettledKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  function handleCopySummary() {
    const text = formatTripSummaryText(tripName, result);
    navigator.clipboard?.writeText(text);
    toast.success("คัดลอกสรุปยอดแล้ว นำไปวางในกลุ่ม LINE ได้เลย!");
  }

  function handleResetAll() {
    setTripName("ทริปต่างจังหวัด");
    setParticipants([]);
    setItems([]);
    setSettledKeys([]);
    setQuickInputs({});
    toast.success("ล้างข้อมูลคำนวณทั้งหมดแล้ว");
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Users className="size-6 text-primary" />
            คำนวณหารบิลทริป
          </h1>
          <p className="text-sm text-muted-foreground">
            กรอกชื่อเพื่อนแล้วพิมพ์ยอดที่แต่ละคนจ่าย เช่น &ldquo;80 90 90&rdquo; ระบบคำนวณหารเท่ากันให้อัตโนมัติ (ไม่บันทึกลงฐานข้อมูล)
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {participants.length > 0 && items.length > 0 && (
            <Button size="sm" className="gap-1.5" onClick={handleCopySummary}>
              <Copy className="size-4" />
              คัดลอกสรุปส่ง LINE
            </Button>
          )}
          {(participants.length > 0 || items.length > 0) && (
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={handleResetAll}
            >
              <RotateCcw className="size-3.5" />
              ล้างทั้งหมด
            </Button>
          )}
        </div>
      </div>

      {/* Step 1: Trip name + Add Participants */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">1. ชื่อทริป & รายชื่อสมาชิก</CardTitle>
          <CardDescription>
            เพิ่มชื่อเพื่อนในทริป (พิมพ์ทีละชื่อ หรือคั่นด้วยลูกน้ำ เช่น เบ้น, ต้น, มิ้นท์)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="trip-name">ชื่อทริป / กิจกรรม</Label>
              <Input
                id="trip-name"
                placeholder="เช่น ทริปเขาใหญ่"
                value={tripName}
                onChange={(e) => setTripName(e.target.value)}
              />
            </div>

            <form onSubmit={handleAddPerson} className="space-y-1.5">
              <Label htmlFor="add-person">เพิ่มชื่อเพื่อน</Label>
              <div className="flex gap-2">
                <Input
                  id="add-person"
                  placeholder="เช่น เบ้น หรือ เบ้น, ต้น, มิ้นท์"
                  value={newPersonName}
                  onChange={(e) => setNewPersonName(e.target.value)}
                />
                <Button type="submit" size="sm" className="gap-1 shrink-0 h-9">
                  <UserPlus className="size-4" />
                  เพิ่ม
                </Button>
              </div>
            </form>
          </div>
        </CardContent>
      </Card>

      {/* Step 2: Per-person Quick Entry Cards */}
      {participants.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold">
              2. กรอกยอดที่แต่ละคนจ่าย ({participants.length} คน)
            </h2>
            <Button
              type="button"
              variant={showCustomBill ? "secondary" : "outline"}
              size="sm"
              className="gap-1.5 text-xs h-8"
              onClick={() => setShowCustomBill((prev) => !prev)}
            >
              <SlidersHorizontal className="size-3.5" />
              {showCustomBill ? "ซ่อนบิลหารเฉพาะบางคน" : "บิลหารเฉพาะบางคน"}
            </Button>
          </div>

          {/* Optional Custom-split bill form */}
          {showCustomBill && (
            <Card className="border-dashed">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">
                  เพิ่มบิลแบบหารเฉพาะบางคน (เช่น บิลที่ไม่ได้กินครบทุกคน)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAddCustomBill} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <Input
                      placeholder="ชื่อบิล (เช่น เครื่องดื่ม)"
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                    />
                    <Input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      placeholder="จำนวนเงิน (บาท)"
                      value={customAmount}
                      onChange={(e) => setCustomAmount(e.target.value)}
                    />
                    <select
                      aria-label="คนออกเงินก่อน"
                      className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm"
                      value={customPaidBy}
                      onChange={(e) => setCustomPaidBy(e.target.value)}
                    >
                      {participants.map((p) => (
                        <option key={p} value={p}>
                          คนจ่าย: {p}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-xs text-muted-foreground">
                      หารกัน ({customSplitAmong.length}/{participants.length} คน):
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {participants.map((p) => {
                        const checked = customSplitAmong.includes(p);
                        return (
                          <button
                            key={p}
                            type="button"
                            onClick={() =>
                              setCustomSplitAmong((prev) =>
                                prev.includes(p)
                                  ? prev.filter((x) => x !== p)
                                  : [...prev, p]
                              )
                            }
                            className={cn(
                              "px-2.5 py-1 rounded-full text-xs border transition-colors",
                              checked
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border text-muted-foreground hover:bg-muted"
                            )}
                          >
                            {p}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <Button type="submit" size="sm" className="gap-1">
                    <Plus className="size-3.5" />
                    เพิ่มบิลนี้
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Person Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {participants.map((name) => {
              const personItems = items.filter((it) => it.paidBy === name);
              const personTotal = sumMoney(personItems.map((it) => it.amount));

              return (
                <Card key={name}>
                  <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <CardTitle className="text-base truncate">
                        {name}
                      </CardTitle>
                      <Badge variant="secondary" className="tabular-nums text-xs">
                        รวม {formatTHB(personTotal, { decimals: 0 })}
                      </Badge>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7 text-muted-foreground hover:text-destructive"
                      aria-label={`ลบ ${name}`}
                      onClick={() => handleRemovePerson(name)}
                    >
                      <X className="size-3.5" />
                    </Button>
                  </CardHeader>

                  <CardContent className="space-y-3">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleAddQuickAmounts(name);
                      }}
                      className="flex gap-2"
                    >
                      <Input
                        inputMode="decimal"
                        placeholder="พิมพ์ยอด เช่น 80 90 90 แล้วกด Enter"
                        value={quickInputs[name] ?? ""}
                        onChange={(e) =>
                          setQuickInputs((prev) => ({
                            ...prev,
                            [name]: e.target.value,
                          }))
                        }
                      />
                      <Button
                        type="submit"
                        size="sm"
                        variant="secondary"
                        className="shrink-0 h-9 px-3"
                      >
                        <Plus className="size-4" />
                      </Button>
                    </form>

                    {personItems.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        ยังไม่ได้จ่าย (฿0)
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {personItems.map((it) => (
                          <Badge
                            key={it.id}
                            variant="outline"
                            className="gap-1 py-1 pl-2 pr-1 text-xs font-normal tabular-nums"
                          >
                            {it.label && (
                              <span className="text-muted-foreground">
                                {it.label}:
                              </span>
                            )}
                            <span className="font-medium">
                              {formatTHB(it.amount, { decimals: 0 })}
                            </span>
                            {it.splitAmong && (
                              <span className="text-[10px] text-primary">
                                (หาร {it.splitAmong.length})
                              </span>
                            )}
                            <button
                              type="button"
                              aria-label="ลบยอดนี้"
                              onClick={() => handleRemoveItem(it.id)}
                              className="ml-0.5 rounded-full p-0.5 hover:bg-destructive/15 hover:text-destructive"
                            >
                              <X className="size-3" />
                            </button>
                          </Badge>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Step 3: Live Settlement Summary */}
      {participants.length >= 2 && items.length > 0 && (
        <div className="space-y-4">
          {/* Totals */}
          <div className="grid grid-cols-2 gap-3">
            <Card>
              <CardHeader className="pb-1">
                <CardDescription>ยอดรวมทั้งทริป</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold tabular-nums">
                  {formatTHB(result.totalSpent)}
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  ทั้งหมด {items.length} รายการ
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-1">
                <CardDescription>เฉลี่ยคนละ</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-primary tabular-nums">
                  {formatTHB(result.equalAverage)}
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  หาร {participants.length} คน
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Minimum Transfers */}
          <Card className="border-primary/30 bg-primary/[0.03]">
            <CardHeader className="pb-3 flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="text-base">
                  3. สรุปใครต้องโอนให้ใคร ({result.transfers.length} รายการ)
                </CardTitle>
                <CardDescription>
                  คำนวณให้โอนเคลียร์ยอดน้อยครั้งที่สุด ติ๊กถูกเมื่อโอนแล้ว
                </CardDescription>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5"
                onClick={handleCopySummary}
              >
                <Copy className="size-3.5" />
                คัดลอก
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {result.transfers.length === 0 ? (
                <div className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400 py-2">
                  <CheckCircle2 className="size-4" />
                  ทุกคนจ่ายเท่ากันพอดี ไม่ต้องโอนเพิ่ม!
                </div>
              ) : (
                result.transfers.map((t) => {
                  const isSettled = settledKeys.includes(t.key);
                  return (
                    <label
                      key={t.key}
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-lg border p-3 bg-background cursor-pointer transition-opacity",
                        isSettled && "opacity-55 line-through"
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={isSettled}
                          onChange={() => toggleSettled(t.key)}
                          className="size-4 rounded border-input accent-primary shrink-0"
                        />
                        <div className="flex items-center gap-1.5 text-sm font-medium flex-wrap">
                          <span>{t.from}</span>
                          <ArrowRight className="size-3.5 text-muted-foreground shrink-0" />
                          <span>{t.to}</span>
                        </div>
                      </div>
                      <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                        {formatTHB(t.amount)}
                      </span>
                    </label>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Per-person breakdown */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">สรุปรายคน</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {result.balances.map((b) => {
                const netNum = Number(b.net);
                return (
                  <div
                    key={b.name}
                    className="flex items-center justify-between py-2.5 gap-2 text-sm"
                  >
                    <div>
                      <div className="font-medium">{b.name}</div>
                      <div className="text-xs text-muted-foreground">
                        จ่ายไป {formatTHB(b.paid)} • ส่วนแบ่ง {formatTHB(b.share)}
                      </div>
                    </div>
                    <span
                      className={cn(
                        "font-semibold tabular-nums",
                        netNum > 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : netNum < 0
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-muted-foreground"
                      )}
                    >
                      {netNum > 0
                        ? `ได้คืน ${formatTHB(b.net, { showSign: true })}`
                        : netNum < 0
                          ? `ต้องจ่าย ${formatTHB(b.net)}`
                          : "พอดี (฿0)"}
                    </span>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
