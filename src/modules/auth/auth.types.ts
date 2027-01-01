import type { UserRole, UserStatus } from "@/lib/mock-store";

export type { UserRole, UserStatus };

export interface UserRecord {
  id: string;
  lineUserId: string | null;
  username?: string | null;
  displayName: string;
  avatarUrl: string | null;
  role: UserRole;
  status: UserStatus;
  currency: string;
  timezone: string;
  billingCycleDay: number;
  enabledModules: string[];
  hiddenCategoryIds?: string[];
  notifyWeekly: boolean;
  notifyMonthly: boolean;
  notifyBudgetAlert: boolean;
  notifyDailyReminder: boolean;
  createdAt: string;
  lastLoginAt: string;
}

export interface InviteCodeRecord {
  id: string;
  code: string;
  maxUses: number;
  usedCount: number;
  expiresAt: string | null;
  createdById: string;
}

export interface SessionPayload {
  userId: string;
  role: UserRole;
}

export interface UserWithPasswordRecord extends UserRecord {
  passwordHash: string | null;
}

export interface CreateUserInput {
  lineUserId?: string | null;
  username?: string | null;
  passwordHash?: string | null;
  displayName: string;
  avatarUrl?: string | null;
  role?: UserRole;
  status?: UserStatus;
  initialWallets?: Array<{ name: string; color?: string | null }>;
}

export interface UpdateUserSettingsInput {
  displayName?: string;
  billingCycleDay?: number;
  enabledModules?: string[];
  notifyWeekly?: boolean;
  notifyMonthly?: boolean;
  notifyBudgetAlert?: boolean;
  notifyDailyReminder?: boolean;
}
