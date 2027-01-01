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

const updateWalletSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullable()
    .optional(),
  logoUrl: logoUrlSchema,
  initialBalance: z
    .union([z.string(), z.number()])
    .transform((v) => String(v))
    .refine((v) => !Number.isNaN(Number(v)))
    .optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE" || user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่แก้ไขบัญชีธนาคารได้" },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = updateWalletSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const repo = await getFinanceRepository();
  const wallet = await repo.updateWallet(id, parsed.data);
  if (!wallet) {
    return NextResponse.json({ error: "ไม่พบบัญชีที่ต้องการแก้ไข" }, { status: 404 });
  }

  return NextResponse.json({ wallet });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE" || user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "เฉพาะผู้ดูแลระบบ (ADMIN) เท่านั้นที่ลบบัญชีธนาคารได้" },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const repo = await getFinanceRepository();
  const ok = await repo.deleteWallet(id);
  if (!ok) {
    return NextResponse.json({ error: "ไม่พบบัญชีที่ต้องการลบ" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
