import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthRepository, getSessionUser } from "@/modules/auth";

const createInviteSchema = z.object({
  code: z
    .string()
    .trim()
    .min(4, "รหัสเชิญต้องมีอย่างน้อย 4 ตัวอักษร")
    .max(24),
  maxUses: z.coerce.number().int().min(1).max(100).default(5),
});

export async function POST(request: Request) {
  const admin = await getSessionUser();
  if (!admin || admin.status !== "ACTIVE" || admin.role !== "ADMIN") {
    return NextResponse.json({ error: "เฉพาะผู้ดูแลระบบเท่านั้น" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createInviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const repo = await getAuthRepository();
  const invite = await repo.createInviteCode({
    code: parsed.data.code,
    maxUses: parsed.data.maxUses,
    createdById: admin.id,
  });

  return NextResponse.json({ invite }, { status: 201 });
}
