import { getPrismaClient } from "@/lib/prisma";
import type { AuthRepository } from "./auth.repository";
import type {
  CreateUserInput,
  InviteCodeRecord,
  UpdateUserSettingsInput,
  UserRecord,
  UserStatus,
  UserWithPasswordRecord,
} from "./auth.types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapPrismaUser(u: any): UserRecord {
  return {
    id: u.id,
    lineUserId: u.lineUserId ?? null,
    username: u.username ?? null,
    displayName: u.displayName,
    avatarUrl: u.avatarUrl ?? null,
    role: u.role,
    status: u.status,
    currency: u.currency,
    timezone: u.timezone,
    billingCycleDay: u.billingCycleDay,
    enabledModules: Array.isArray(u.enabledModules) ? u.enabledModules : [],
    hiddenCategoryIds: Array.isArray(u.hiddenCategoryIds)
      ? u.hiddenCategoryIds
      : [],
    notifyWeekly: u.notifyWeekly,
    notifyMonthly: u.notifyMonthly,
    notifyBudgetAlert: u.notifyBudgetAlert,
    notifyDailyReminder: u.notifyDailyReminder,
    createdAt: u.createdAt instanceof Date ? u.createdAt.toISOString() : u.createdAt,
    lastLoginAt:
      u.lastLoginAt instanceof Date ? u.lastLoginAt.toISOString() : u.lastLoginAt,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapPrismaInvite(ic: any): InviteCodeRecord {
  return {
    id: ic.id,
    code: ic.code,
    maxUses: ic.maxUses,
    usedCount: ic.usedCount,
    expiresAt: ic.expiresAt instanceof Date ? ic.expiresAt.toISOString() : ic.expiresAt ?? null,
    createdById: ic.createdById,
  };
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class PrismaAuthRepository implements AuthRepository {
  private async db() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (await getPrismaClient()) as any;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    if (!UUID_REGEX.test(id)) return null;
    const db = await this.db();
    const user = await db.user.findUnique({ where: { id } });
    return user ? mapPrismaUser(user) : null;
  }

  async findUserWithPasswordById(
    id: string
  ): Promise<UserWithPasswordRecord | null> {
    if (!UUID_REGEX.test(id)) return null;
    const db = await this.db();
    const user = await db.user.findUnique({ where: { id } });
    if (!user) return null;
    return {
      ...mapPrismaUser(user),
      passwordHash: user.passwordHash ?? null,
    };
  }

  async findUserByLineUserId(lineUserId: string): Promise<UserRecord | null> {
    const db = await this.db();
    const user = await db.user.findUnique({ where: { lineUserId } });
    return user ? mapPrismaUser(user) : null;
  }

  async findUserByUsername(
    username: string
  ): Promise<UserWithPasswordRecord | null> {
    const db = await this.db();
    const user = await db.user.findUnique({
      where: { username: username.trim().toLowerCase() },
    });
    if (!user) return null;
    return {
      ...mapPrismaUser(user),
      passwordHash: user.passwordHash ?? null,
    };
  }

  async countUsers(): Promise<number> {
    const db = await this.db();
    return db.user.count();
  }

  async listUsers(): Promise<UserRecord[]> {
    const db = await this.db();
    const users = await db.user.findMany({ orderBy: { createdAt: "desc" } });
    return users.map(mapPrismaUser);
  }

  async createUser(input: CreateUserInput): Promise<UserRecord> {
    const db = await this.db();
    const walletsToCreate =
      input.initialWallets && input.initialWallets.length > 0
        ? input.initialWallets.map((w) => ({
            name: w.name.trim(),
            color: w.color ?? null,
            initialBalance: 0,
          }))
        : [
            { name: "เงินสด", color: "#10b981", initialBalance: 0 },
            { name: "บัญชีธนาคาร", color: "#475569", initialBalance: 0 },
          ];

    const user = await db.user.create({
      data: {
        lineUserId: input.lineUserId ?? null,
        username: input.username?.trim().toLowerCase() ?? null,
        passwordHash: input.passwordHash ?? null,
        displayName: input.displayName,
        avatarUrl: input.avatarUrl ?? null,
        role: input.role ?? "MEMBER",
        status: input.status ?? "PENDING",
        wallets: {
          create: walletsToCreate,
        },
      },
    });
    return mapPrismaUser(user);
  }

  async updateLastLogin(userId: string): Promise<UserRecord | null> {
    const db = await this.db();
    const user = await db.user.update({
      where: { id: userId },
      data: { lastLoginAt: new Date() },
    });
    return mapPrismaUser(user);
  }

  async updateUserStatus(
    userId: string,
    status: UserStatus
  ): Promise<UserRecord | null> {
    const db = await this.db();
    const user = await db.user.update({
      where: { id: userId },
      data: { status },
    });
    return mapPrismaUser(user);
  }

  async updateUserPassword(
    userId: string,
    passwordHash: string
  ): Promise<boolean> {
    if (!UUID_REGEX.test(userId)) return false;
    const db = await this.db();
    const res = await db.user.updateMany({
      where: { id: userId },
      data: { passwordHash },
    });
    return res.count > 0;
  }

  async hideSystemCategory(
    userId: string,
    categoryId: string
  ): Promise<string[]> {
    const db = await this.db();
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { hiddenCategoryIds: true },
    });
    const set = new Set<string>(user?.hiddenCategoryIds ?? []);
    set.add(categoryId);
    const next = Array.from(set);
    await db.user.update({
      where: { id: userId },
      data: { hiddenCategoryIds: next },
    });
    return next;
  }

  async restoreSystemCategories(userId: string): Promise<void> {
    const db = await this.db();
    await db.user.update({
      where: { id: userId },
      data: { hiddenCategoryIds: [] },
    });
  }

  async updateUserSettings(
    userId: string,
    input: UpdateUserSettingsInput
  ): Promise<UserRecord | null> {
    const db = await this.db();
    const user = await db.user.update({
      where: { id: userId },
      data: input,
    });
    return mapPrismaUser(user);
  }

  async redeemInviteCode(
    userId: string,
    code: string
  ): Promise<{ ok: true; user: UserRecord } | { ok: false; error: string }> {
    const db = await this.db();
    const normalized = code.trim().toUpperCase();
    const invite = await db.inviteCode.findUnique({ where: { code: normalized } });
    if (!invite) return { ok: false, error: "รหัสเชิญไม่ถูกต้อง" };
    if (invite.usedCount >= invite.maxUses) {
      return { ok: false, error: "รหัสเชิญนี้ถูกใช้งานครบจำนวนแล้ว" };
    }
    if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
      return { ok: false, error: "รหัสเชิญนี้หมดอายุแล้ว" };
    }

    const [, updatedUser] = await db.$transaction([
      db.inviteCode.update({
        where: { id: invite.id },
        data: { usedCount: { increment: 1 } },
      }),
      db.user.update({
        where: { id: userId },
        data: { status: "ACTIVE" },
      }),
    ]);

    return { ok: true, user: mapPrismaUser(updatedUser) };
  }

  async listInviteCodes(): Promise<InviteCodeRecord[]> {
    const db = await this.db();
    const rows = await db.inviteCode.findMany({ orderBy: { createdAt: "desc" } });
    return rows.map(mapPrismaInvite);
  }

  async createInviteCode(input: {
    code: string;
    maxUses: number;
    expiresAt?: string | null;
    createdById: string;
  }): Promise<InviteCodeRecord> {
    const db = await this.db();
    const row = await db.inviteCode.create({
      data: {
        code: input.code.trim().toUpperCase(),
        maxUses: input.maxUses,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        createdById: input.createdById,
      },
    });
    return mapPrismaInvite(row);
  }

  async deleteInviteCode(id: string): Promise<boolean> {
    const db = await this.db();
    await db.inviteCode.delete({ where: { id } });
    return true;
  }
}
