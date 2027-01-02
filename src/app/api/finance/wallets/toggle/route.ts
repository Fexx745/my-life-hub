import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/modules/auth";
import { getFinanceRepository } from "@/modules/finance";

const toggleSchema = z.object({
  bankId: z.string().min(1, "กรุณาระบุธนาคาร"),
  active: z.boolean(),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = toggleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const repo = await getFinanceRepository();
  const wallet = await repo.toggleUserBankWallet(
    user.id,
    parsed.data.bankId,
    parsed.data.active
  );

  return NextResponse.json({ ok: true, wallet });
}
