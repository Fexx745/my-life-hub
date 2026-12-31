import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthRepository, getSessionUser } from "@/modules/auth";
import { getFinanceRepository } from "@/modules/finance";

const updateCategorySchema = z.object({
  name: z.string().trim().min(1).max(50).optional(),
  type: z.enum(["INCOME", "EXPENSE"]).optional(),
  icon: z.string().trim().min(1).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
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
  const parsed = updateCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const repo = await getFinanceRepository();
  const category = await repo.updateCategory(user.id, id, parsed.data);
  if (!category) {
    return NextResponse.json(
      { error: "ไม่พบหมวดหมู่ส่วนตัว หรือไม่สามารถแก้ไขหมวดหมู่ระบบได้" },
      { status: 404 }
    );
  }

  return NextResponse.json({ category });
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
  const repo = await getFinanceRepository();
  const ok = await repo.deleteCategory(user.id, id);
  if (ok) {
    return NextResponse.json({ ok: true, hidden: false });
  }

  // Check if it's a system category -> hide it for this user only
  const allCats = await repo.listCategories(user.id);
  const targetSys = allCats.find((c) => c.id === id && c.userId === null);
  if (targetSys) {
    const authRepo = await getAuthRepository();
    await authRepo.hideSystemCategory(user.id, id);
    return NextResponse.json({ ok: true, hidden: true });
  }

  return NextResponse.json(
    { error: "ไม่พบหมวดหมู่ที่ต้องการลบ" },
    { status: 404 }
  );
}
