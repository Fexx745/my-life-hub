import { randomUUID } from "node:crypto";
import { nowBangkok } from "@/lib/date";
import { getMockStore } from "@/lib/mock-store";
import type { AuthRepository } from "./auth.repository";
import type {
  CreateUserInput,
  InviteCodeRecord,
  UpdateUserSettingsInput,
  UserRecord,
  UserStatus,
  UserWithPasswordRecord,
} from "./auth.types";

export class MockAuthRepository implements AuthRepository {
  async findUserById(id: string): Promise<UserRecord | null> {
    const store = getMockStore();
    return store.users.find((u) => u.id === id) ?? null;
  }

  async findUserWithPasswordById(
    id: string
  ): Promise<UserWithPasswordRecord | null> {
    const store = getMockStore();
    const found = store.users.find((u) => u.id === id);
    if (!found) return null;
    return { ...found, passwordHash: found.passwordHash ?? null };
  }

  async findUserByLineUserId(lineUserId: string): Promise<UserRecord | null> {
    const store = getMockStore();
    return store.users.find((u) => u.lineUserId === lineUserId) ?? null;
  }

  async findUserByUsername(
    username: string
  ): Promise<UserWithPasswordRecord | null> {
    const store = getMockStore();
    const normalized = username.trim().toLowerCase();
    const found = store.users.find(
      (u) => u.username?.toLowerCase() === normalized
    );
    if (!found) return null;
    return { ...found, passwordHash: found.passwordHash ?? null };
  }

  async countUsers(): Promise<number> {
    return getMockStore().users.length;
  }

  async listUsers(): Promise<UserRecord[]> {
    const store = getMockStore();
    return [...store.users];
  }

  async createUser(input: CreateUserInput): Promise<UserRecord> {
    const store = getMockStore();
    const now = nowBangkok().toISOString();
    const user: UserRecord & { passwordHash?: string | null } = {
      id: `user-${randomUUID().slice(0, 8)}`,
      lineUserId: input.lineUserId ?? null,
      username: input.username?.trim().toLowerCase() ?? null,
      passwordHash: input.passwordHash ?? null,
      displayName: input.displayName,
      avatarUrl: input.avatarUrl ?? null,
      role: input.role ?? "MEMBER",
      status: input.status ?? "PENDING",
      currency: "THB",
      timezone: "Asia/Bangkok",
      billingCycleDay: 1,
      enabledModules: ["finance", "notes", "subscriptions"],
      notifyWeekly: true,
      notifyMonthly: true,
      notifyBudgetAlert: true,
      notifyDailyReminder: false,
      createdAt: now,
      lastLoginAt: now,
    };
    store.users.push(user);

    // Create initial wallets for new user
    const walletsToCreate =
      input.initialWallets && input.initialWallets.length > 0
        ? input.initialWallets
        : [
            { name: "เงินสด", color: "#10b981" },
            { name: "บัญชีธนาคาร", color: "#475569" },
          ];

    for (const w of walletsToCreate) {
      store.wallets.push({
        id: `wallet-${randomUUID().slice(0, 8)}`,
        userId: user.id,
        name: w.name.trim(),
        color: w.color ?? null,
        logoUrl: null,
        initialBalance: "0.00",
        isActive: true,
      });
    }

    return user;
  }

  async updateLastLogin(userId: string): Promise<UserRecord | null> {
    const store = getMockStore();
    const user = store.users.find((u) => u.id === userId);
    if (!user) return null;
    user.lastLoginAt = nowBangkok().toISOString();
    return user;
  }

  async updateUserStatus(
    userId: string,
    status: UserStatus
  ): Promise<UserRecord | null> {
    const store = getMockStore();
    const user = store.users.find((u) => u.id === userId);
    if (!user) return null;
    user.status = status;
    return user;
  }

  async updateUserPassword(
    userId: string,
    passwordHash: string
  ): Promise<boolean> {
    const store = getMockStore();
    const user = store.users.find((u) => u.id === userId);
    if (!user) return false;
    user.passwordHash = passwordHash;
    return true;
  }

  async hideSystemCategory(
    userId: string,
    categoryId: string
  ): Promise<string[]> {
    const store = getMockStore();
    const user = store.users.find((u) => u.id === userId);
    if (!user) return [];
    const set = new Set(user.hiddenCategoryIds ?? []);
    set.add(categoryId);
    user.hiddenCategoryIds = Array.from(set);
    return user.hiddenCategoryIds;
  }

  async restoreSystemCategories(userId: string): Promise<void> {
    const store = getMockStore();
    const user = store.users.find((u) => u.id === userId);
    if (user) user.hiddenCategoryIds = [];
  }

  async updateUserSettings(
    userId: string,
    input: UpdateUserSettingsInput
  ): Promise<UserRecord | null> {
    const store = getMockStore();
    const user = store.users.find((u) => u.id === userId);
    if (!user) return null;
    Object.assign(user, input);
    return user;
  }

  async redeemInviteCode(
    userId: string,
    code: string
  ): Promise<{ ok: true; user: UserRecord } | { ok: false; error: string }> {
    const store = getMockStore();
    const user = store.users.find((u) => u.id === userId);
    if (!user) {
      return { ok: false, error: "ไม่พบข้อมูลผู้ใช้" };
    }
    if (user.status === "BANNED") {
      return { ok: false, error: "บัญชีนี้ถูกระงับการใช้งาน" };
    }

    const normalized = code.trim().toUpperCase();
    const invite = store.inviteCodes.find(
      (ic) => ic.code.toUpperCase() === normalized
    );
    if (!invite) {
      return { ok: false, error: "รหัสเชิญไม่ถูกต้อง" };
    }
    if (invite.usedCount >= invite.maxUses) {
      return { ok: false, error: "รหัสเชิญนี้ถูกใช้งานครบจำนวนแล้ว" };
    }
    if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
      return { ok: false, error: "รหัสเชิญนี้หมดอายุแล้ว" };
    }

    invite.usedCount += 1;
    user.status = "ACTIVE";
    return { ok: true, user };
  }

  async listInviteCodes(): Promise<InviteCodeRecord[]> {
    const store = getMockStore();
    return [...store.inviteCodes];
  }

  async createInviteCode(input: {
    code: string;
    maxUses: number;
    expiresAt?: string | null;
    createdById: string;
  }): Promise<InviteCodeRecord> {
    const store = getMockStore();
    const record: InviteCodeRecord = {
      id: `invite-${randomUUID().slice(0, 8)}`,
      code: input.code.trim().toUpperCase(),
      maxUses: input.maxUses,
      usedCount: 0,
      expiresAt: input.expiresAt ?? null,
      createdById: input.createdById,
    };
    store.inviteCodes.push(record);
    return record;
  }

  async deleteInviteCode(id: string): Promise<boolean> {
    const store = getMockStore();
    const idx = store.inviteCodes.findIndex((ic) => ic.id === id);
    if (idx === -1) return false;
    store.inviteCodes.splice(idx, 1);
    return true;
  }
}
