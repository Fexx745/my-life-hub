import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/modules/auth";
import { getFinanceRepository } from "@/modules/finance";

const logoUrlSchema = z
  .string()
  .max(150_000, "ขนาดรูปโลโก้ใหญ่เกินไป")
  .refine(
    (v) =>
      v.startsWith("data:image/png;base64,") ||
      v.startsWith("data:image/jpeg;base64,") ||
      v.startsWith("data:image/webp;base64,") ||
      v.startsWith("data:image/gif;base64,") ||
      v.startsWith("https://"),
    { message: "รูปแบบไฟล์โลโก้ไม่รองรับ" }
  )
  .nullable()
  .optional();

const createBankSchema = z.object({
  name: z.string().trim().min(1, "กรุณาระบุชื่อธนาคาร").max(60),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullable()
    .optional(),
  logoUrl: logoUrlSchema,
  isActive: z.boolean().optional(),
  sortOrder: z.coerce.number().int().optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE" || user.role !== "ADMIN") {
    return NextResponse.json({ error: "เฉพาะผู้ดูแลระบบเท่านั้น" }, { status: 403 });
  }

  const repo = await getFinanceRepository();
  const banks = await repo.listBankCatalog(true);
  return NextResponse.json({ banks });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE" || user.role !== "ADMIN") {
    return NextResponse.json({ error: "เฉพาะผู้ดูแลระบบเท่านั้น" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createBankSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const repo = await getFinanceRepository();
  const bank = await repo.createBankCatalog(parsed.data);
  return NextResponse.json({ bank }, { status: 201 });
}
