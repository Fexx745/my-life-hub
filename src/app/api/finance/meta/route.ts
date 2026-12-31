import { NextResponse } from "next/server";
import { getSessionUser } from "@/modules/auth";
import { getFinanceRepository } from "@/modules/finance";

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const repo = await getFinanceRepository();
  const [allCategories, wallets] = await Promise.all([
    repo.listCategories(user.id),
    repo.listWallets(user.id),
  ]);

  const hidden = new Set(user.hiddenCategoryIds ?? []);
  const categories = allCategories.filter(
    (c) => !(c.userId === null && hidden.has(c.id))
  );

  return NextResponse.json({ categories, wallets });
}
