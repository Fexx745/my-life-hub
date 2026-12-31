import { NextResponse } from "next/server";
import { getSessionUser } from "@/modules/auth";
import { getDashboardSummary } from "@/modules/finance";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const monthYear = searchParams.get("monthYear") ?? undefined;

  if (monthYear && !/^\d{4}-\d{2}$/.test(monthYear)) {
    return NextResponse.json(
      { error: "รูปแบบเดือนไม่ถูกต้อง (ต้องเป็น YYYY-MM)" },
      { status: 400 }
    );
  }

  const summary = await getDashboardSummary(user, monthYear);
  return NextResponse.json(summary);
}
