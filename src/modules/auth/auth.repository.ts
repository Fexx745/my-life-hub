import type {
  CreateUserInput,
  InviteCodeRecord,
  UpdateUserSettingsInput,
  UserRecord,
  UserStatus,
  UserWithPasswordRecord,
} from "./auth.types";

export interface AuthRepository {
  findUserById(id: string): Promise<UserRecord | null>;
  findUserWithPasswordById(id: string): Promise<UserWithPasswordRecord | null>;
  findUserByLineUserId(lineUserId: string): Promise<UserRecord | null>;
  findUserByUsername(username: string): Promise<UserWithPasswordRecord | null>;
  countUsers(): Promise<number>;
  listUsers(): Promise<UserRecord[]>;
  createUser(input: CreateUserInput): Promise<UserRecord>;
  updateLastLogin(userId: string): Promise<UserRecord | null>;
  updateUserStatus(userId: string, status: UserStatus): Promise<UserRecord | null>;
  updateUserPassword(userId: string, passwordHash: string): Promise<boolean>;
  hideSystemCategory(userId: string, categoryId: string): Promise<string[]>;
  restoreSystemCategories(userId: string): Promise<void>;
  updateUserSettings(
    userId: string,
    input: UpdateUserSettingsInput
  ): Promise<UserRecord | null>;
  redeemInviteCode(
    userId: string,
    code: string
  ): Promise<{ ok: true; user: UserRecord } | { ok: false; error: string }>;
  listInviteCodes(): Promise<InviteCodeRecord[]>;
  createInviteCode(input: {
    code: string;
    maxUses: number;
    expiresAt?: string | null;
    createdById: string;
  }): Promise<InviteCodeRecord>;
  deleteInviteCode(id: string): Promise<boolean>;
}
