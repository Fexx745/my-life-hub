import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/modules/auth";
import { getFinanceRepository } from "@/modules/finance";

const createCategorySchema = z.object({
  name: z.string().trim().min(1, "กรุณาระบุชื่อหมวดหมู่").max(50),
  type: z.enum(["INCOME", "EXPENSE"]),
  icon: z.string().trim().min(1).default("MoreHorizontal"),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "รูปแบบสีไม่ถูกต้อง")
    .default("#64748b"),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const repo = await getFinanceRepository();
  const allCategories = await repo.listCategories(user.id);
  const hidden = new Set(user.hiddenCategoryIds ?? []);
  const categories = allCategories.filter(
    (c) => !(c.userId === null && hidden.has(c.id))
  );
  return NextResponse.json({
    categories,
    hiddenCount: hidden.size,
  });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลหมวดหมู่ไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const repo = await getFinanceRepository();
  const category = await repo.createCategory(user.id, parsed.data);
  return NextResponse.json({ category }, { status: 201 });
}
