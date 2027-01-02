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
  bankId: z.string().nullable().optional(),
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
  isSavings: z.boolean().optional(),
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
  const parsed = updateWalletSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const repo = await getFinanceRepository();

  if (parsed.data.bankId) {
    const [catalog, userWallets] = await Promise.all([
      repo.listBankCatalog(true),
      repo.listWallets(user.id),
    ]);
    const targetBank = catalog.find((b) => b.id === parsed.data.bankId);
    if (!targetBank) {
      return NextResponse.json(
        { error: "ไม่พบธนาคารระบบที่ต้องการเชื่อม" },
        { status: 400 }
      );
    }
    const alreadyLinked = userWallets.some(
      (w) => w.id !== id && w.bankId === parsed.data.bankId
    );
    if (alreadyLinked) {
      return NextResponse.json(
        { error: `คุณเปิดใช้งาน "${targetBank.name}" อยู่แล้ว` },
        { status: 400 }
      );
    }
  }

  const wallet = await repo.updateWallet(
    user.id,
    id,
    parsed.data,
    user.role === "ADMIN"
  );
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
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const { id } = await context.params;
  const repo = await getFinanceRepository();
  const ok = await repo.deleteWallet(user.id, id, user.role === "ADMIN");
  if (!ok) {
    return NextResponse.json({ error: "ไม่พบบัญชีที่ต้องการลบ" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
