import { NextResponse } from "next/server";
import { z } from "zod";
import { toDecimal, toMoneyString } from "@/lib/money";
import { getSessionUser } from "@/modules/auth";
import { getSavingsRepository } from "@/modules/savings";

const updateSavingSchema = z.object({
  monthYear: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  kind: z.enum(["DEPOSIT", "WITHDRAW"]).optional(),
  title: z.string().trim().min(1).max(120).optional(),
  amount: z
    .union([z.string(), z.number()])
    .transform((v) => String(v))
    .refine((v) => !Number.isNaN(Number(v)) && Number(v) !== 0)
    .optional(),
  note: z.string().max(300).nullable().optional(),
  savedDate: z.string().min(1).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = updateSavingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const { kind, amount, ...rest } = parsed.data;
  let finalAmount: string | undefined = amount;
  if (amount !== undefined && kind !== undefined) {
    const absDec = toDecimal(amount).abs();
    finalAmount =
      kind === "WITHDRAW" ? toMoneyString(absDec.neg()) : toMoneyString(absDec);
  }

  const repo = await getSavingsRepository();
  const entry = await repo.updateSaving(user.id, id, {
    ...rest,
    ...(finalAmount !== undefined ? { amount: finalAmount } : {}),
  });
  if (!entry) {
    return NextResponse.json({ error: "ไม่พบรายการ" }, { status: 404 });
  }

  return NextResponse.json({ entry });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const { id } = await context.params;
  const repo = await getSavingsRepository();
  const ok = await repo.deleteSaving(user.id, id);
  if (!ok) {
    return NextResponse.json({ error: "ไม่พบรายการ" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
