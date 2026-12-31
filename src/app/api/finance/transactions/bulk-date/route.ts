import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/modules/auth";
import { getFinanceRepository } from "@/modules/finance";

const bulkDateSchema = z.object({
  ids: z.array(z.string().min(1)).min(1, "กรุณาเลือกอย่างน้อย 1 รายการ"),
  transactionDate: z.string().min(1, "กรุณาระบุวันที่ใหม่"),
});

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = bulkDateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const repo = await getFinanceRepository();
  const updatedCount = await repo.bulkUpdateTransactionDate(
    user.id,
    parsed.data.ids,
    parsed.data.transactionDate
  );

  return NextResponse.json({ ok: true, updatedCount });
}
