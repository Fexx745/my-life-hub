import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthRepository, getSessionUser } from "@/modules/auth";

const updateStatusSchema = z.object({
  status: z.enum(["PENDING", "ACTIVE", "BANNED"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await getSessionUser();
  if (!admin || admin.status !== "ACTIVE" || admin.role !== "ADMIN") {
    return NextResponse.json({ error: "เฉพาะผู้ดูแลระบบเท่านั้น" }, { status: 403 });
  }

  const { id } = await context.params;
  if (id === admin.id) {
    return NextResponse.json(
      { error: "ไม่สามารถเปลี่ยนสถานะบัญชีของตัวเองได้" },
      { status: 400 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = updateStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "สถานะไม่ถูกต้อง" }, { status: 400 });
  }

  const repo = await getAuthRepository();
  const updated = await repo.updateUserStatus(id, parsed.data.status);
  if (!updated) {
    return NextResponse.json({ error: "ไม่พบผู้ใช้" }, { status: 404 });
  }

  return NextResponse.json({ user: updated });
}
