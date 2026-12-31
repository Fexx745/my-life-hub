import { NextResponse } from "next/server";
import { getAuthRepository, getSessionUser } from "@/modules/auth";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await getSessionUser();
  if (!admin || admin.status !== "ACTIVE" || admin.role !== "ADMIN") {
    return NextResponse.json({ error: "เฉพาะผู้ดูแลระบบเท่านั้น" }, { status: 403 });
  }

  const { id } = await context.params;
  const repo = await getAuthRepository();
  const ok = await repo.deleteInviteCode(id);
  if (!ok) {
    return NextResponse.json({ error: "ไม่พบรหัสเชิญ" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
