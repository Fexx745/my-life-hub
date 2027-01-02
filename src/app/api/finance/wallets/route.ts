import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/modules/auth";
import { getFinanceRepository, getWalletsWithBalances } from "@/modules/finance";

const logoUrlSchema = z
  .string()
  .max(150_000, "ขนาดรูปโลโก้ใหญ่เกินไป (กรุณาใช้รูปขนาดเล็กกว่า)")
  .refine(
    (v) =>
      v.startsWith("data:image/png;base64,") ||
      v.startsWith("data:image/jpeg;base64,") ||
      v.startsWith("data:image/webp;base64,") ||
      v.startsWith("data:image/gif;base64,") ||
      v.startsWith("https://"),
    { message: "รูปแบบไฟล์โลโก้ไม่รองรับ (ใช้ PNG, JPG, WebP หรือ URL https)" }
  )
  .nullable()
  .optional();

const createWalletSchema = z.object({
  name: z.string().trim().min(1, "กรุณาระบุชื่อบัญชี/กระเป๋าเงิน").max(60),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullable()
    .optional(),
  logoUrl: logoUrlSchema,
  initialBalance: z
    .union([z.string(), z.number()])
    .transform((v) => String(v))
    .refine((v) => !Number.isNaN(Number(v)), {
      message: "ยอดตั้งต้นไม่ถูกต้อง",
    })
    .optional(),
  isSavings: z.boolean().optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const repo = await getFinanceRepository();
  const [data, bankCatalog] = await Promise.all([
    getWalletsWithBalances(user.id),
    repo.listBankCatalog(false),
  ]);
  return NextResponse.json({ ...data, bankCatalog });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createWalletSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลบัญชีไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const repo = await getFinanceRepository();
  const wallet = await repo.createWallet(user.id, parsed.data);
  return NextResponse.json({ wallet }, { status: 201 });
}
