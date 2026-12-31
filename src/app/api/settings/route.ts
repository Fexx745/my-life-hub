import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthRepository, getSessionUser } from "@/modules/auth";

const updateSettingsSchema = z.object({
  displayName: z.string().trim().min(1).max(60).optional(),
  billingCycleDay: z.coerce.number().int().min(1).max(28).optional(),
  enabledModules: z
    .array(z.enum(["finance", "savings", "notes", "subscriptions"]))
    .optional(),
  notifyWeekly: z.boolean().optional(),
  notifyMonthly: z.boolean().optional(),
  notifyBudgetAlert: z.boolean().optional(),
  notifyDailyReminder: z.boolean().optional(),
});

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "ไม่ได้รับอนุญาต" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "ข้อมูลการตั้งค่าไม่ถูกต้อง" },
      { status: 400 }
    );
  }

  const repo = await getAuthRepository();
  const updated = await repo.updateUserSettings(user.id, parsed.data);
  return NextResponse.json({ user: updated });
}
