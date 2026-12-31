import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/modules/auth";
import { getSavingsRepository, getSavingsSummary } from "@/modules/savings";

const createSavingSchema = z.object({
  monthYear: z.string().regex(/^\d{4}-\d{2}$/, "รูปแบบเดือนไม่ถูกต้อง"),
  title: z.string().trim().min(1, "กรุณาระบุชื่อรายการเงินเก็บ").max(120),
  amount: z
    .union([z.string(), z.number()])
    .transform((v) => String(v))
    .refine((v) => !Number.isNaN(Number(v)) && Number(v) > 0, {
      message: "จำนวนเงินต้องมากกว่า 0",
    }),
  note: z.string().max(300).nullable().optional(),
  savedDate: z.string().min(1, "กรุณาระบุวันที่"),
});

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const monthYear = searchParams.get("monthYear") ?? undefined;
  const summary = await getSavingsSummary(user, monthYear);
  return NextResponse.json(summary);
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createSavingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const repo = await getSavingsRepository();
  const entry = await repo.createSaving(user.id, parsed.data);
  return NextResponse.json({ entry }, { status: 201 });
}
