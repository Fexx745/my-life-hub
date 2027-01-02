import { nowBangkok } from "@/lib/date";

export type UserRole = "ADMIN" | "MEMBER";
export type UserStatus = "PENDING" | "ACTIVE" | "BANNED";
export type CategoryType = "INCOME" | "EXPENSE";
export type TransactionType = "INCOME" | "EXPENSE" | "TRANSFER";

export interface MockUser {
  id: string;
  lineUserId: string | null;
  username?: string | null;
  passwordHash?: string | null;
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

export interface MockInviteCode {
  id: string;
  code: string;
  maxUses: number;
  usedCount: number;
  expiresAt: string | null;
  createdById: string;
}

export interface MockCategory {
  id: string;
  userId: string | null;
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
  isActive: boolean;
}

export interface MockBankCatalog {
  id: string;
  name: string;
  color: string | null;
  logoUrl: string | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface MockWallet {
  id: string;
  userId: string | null;
  bankId?: string | null;
  name: string;
  color?: string | null;
  logoUrl?: string | null;
  initialBalance: string;
  isSavings?: boolean;
  isActive: boolean;
}

export interface MockTransaction {
  id: string;
  userId: string;
  categoryId: string;
  walletId: string | null;
  toWalletId?: string | null;
  type: TransactionType;
  amount: string;
  note: string | null;
  transactionDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface MockMonthlyBudget {
  id: string;
  userId: string;
  categoryId: string;
  monthYear: string;
  limitAmount: string;
  alerted80At: string | null;
  alerted100At: string | null;
}

export interface MockSubscription {
  id: string;
  userId: string;
  name: string;
  amount: string;
  dueDay: number;
  categoryId: string | null;
  isActive: boolean;
  lastNotifiedMonth: string | null;
  lastPaidMonth?: string | null;
}

export interface MockNote {
  id: string;
  userId: string;
  noteType?: "GENERAL" | "CREDENTIAL" | "REMINDER";
  title: string;
  content: string;
  tags: string[];
  color: string | null;
  credentialHost?: string | null;
  credentialUsername?: string | null;
  credentialSecret?: string | null;
  remindAt?: string | null;
  remindedAt?: string | null;
  isPinned: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MockNotificationLog {
  id: string;
  userId: string;
  type: string;
  channel: string;
  referenceKey: string | null;
  sentAt: string;
}

export interface MockLineMessage {
  id: string;
  toUserId: string;
  kind: "REPLY" | "PUSH";
  text?: string;
  flexJson?: Record<string, unknown>;
  createdAt: string;
}

export interface MockSavingEntry {
  id: string;
  userId: string;
  transactionId?: string | null;
  monthYear: string;
  title: string;
  amount: string;
  note: string | null;
  savedDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface MockStore {
  users: MockUser[];
  inviteCodes: MockInviteCode[];
  categories: MockCategory[];
  bankCatalog: MockBankCatalog[];
  wallets: MockWallet[];
  transactions: MockTransaction[];
  monthlyBudgets: MockMonthlyBudget[];
  subscriptions: MockSubscription[];
  notes: MockNote[];
  savingEntries: MockSavingEntry[];
  notificationLogs: MockNotificationLog[];
  sentMessages: MockLineMessage[];
}

declare global {
  var __lifeHubMockStore: MockStore | undefined;
}

function createInitialMockStore(): MockStore {
  const now = nowBangkok();
  const currentMonthYear = now.format("YYYY-MM");
  const isoNow = now.toISOString();

  const users: MockUser[] = [
    {
      id: "user-admin-1",
      lineUserId: "U_MOCK_ADMIN_001",
      displayName: "ต้น (แอดมิน)",
      avatarUrl: null,
      role: "ADMIN",
      status: "ACTIVE",
      currency: "THB",
      timezone: "Asia/Bangkok",
      billingCycleDay: 1,
      enabledModules: ["finance", "savings", "notes", "subscriptions"],
      notifyWeekly: true,
      notifyMonthly: true,
      notifyBudgetAlert: true,
      notifyDailyReminder: false,
      createdAt: now.subtract(180, "day").toISOString(),
      lastLoginAt: isoNow,
    },
    {
      id: "user-member-1",
      lineUserId: "U_MOCK_MEMBER_002",
      displayName: "มิ้นท์ (เพื่อน)",
      avatarUrl: null,
      role: "MEMBER",
      status: "ACTIVE",
      currency: "THB",
      timezone: "Asia/Bangkok",
      billingCycleDay: 25,
      enabledModules: ["finance", "notes", "subscriptions"],
      notifyWeekly: true,
      notifyMonthly: true,
      notifyBudgetAlert: true,
      notifyDailyReminder: true,
      createdAt: now.subtract(90, "day").toISOString(),
      lastLoginAt: now.subtract(1, "day").toISOString(),
    },
    {
      id: "user-pending-1",
      lineUserId: "U_MOCK_PENDING_003",
      displayName: "บาส (ผู้ใช้ใหม่)",
      avatarUrl: null,
      role: "MEMBER",
      status: "PENDING",
      currency: "THB",
      timezone: "Asia/Bangkok",
      billingCycleDay: 1,
      enabledModules: ["finance", "savings", "notes", "subscriptions"],
      notifyWeekly: true,
      notifyMonthly: true,
      notifyBudgetAlert: true,
      notifyDailyReminder: false,
      createdAt: now.subtract(2, "hour").toISOString(),
      lastLoginAt: now.subtract(2, "hour").toISOString(),
    },
  ];

  const inviteCodes: MockInviteCode[] = [
    {
      id: "invite-1",
      code: "FRIEND2026",
      maxUses: 10,
      usedCount: 1,
      expiresAt: now.add(30, "day").toISOString(),
      createdById: "user-admin-1",
    },
    {
      id: "invite-2",
      code: "LIFEHUB99",
      maxUses: 5,
      usedCount: 0,
      expiresAt: null,
      createdById: "user-admin-1",
    },
  ];

  const categories: MockCategory[] = [
    {
      id: "cat-inc-salary",
      userId: null,
      name: "เงินเดือน",
      type: "INCOME",
      icon: "Briefcase",
      color: "#10b981",
      isActive: true,
    },
    {
      id: "cat-inc-freelance",
      userId: null,
      name: "รายได้เสริม",
      type: "INCOME",
      icon: "Sparkles",
      color: "#06b6d4",
      isActive: true,
    },
    {
      id: "cat-inc-other",
      userId: null,
      name: "โบนัส/อื่นๆ",
      type: "INCOME",
      icon: "Gift",
      color: "#8b5cf6",
      isActive: true,
    },
    {
      id: "cat-exp-food",
      userId: null,
      name: "อาหารและเครื่องดื่ม",
      type: "EXPENSE",
      icon: "Utensils",
      color: "#f97316",
      isActive: true,
    },
    {
      id: "cat-exp-transport",
      userId: null,
      name: "เดินทาง",
      type: "EXPENSE",
      icon: "Car",
      color: "#3b82f6",
      isActive: true,
    },
    {
      id: "cat-exp-bills",
      userId: null,
      name: "ที่อยู่อาศัย/บิล",
      type: "EXPENSE",
      icon: "Home",
      color: "#ef4444",
      isActive: true,
    },
    {
      id: "cat-exp-shopping",
      userId: null,
      name: "ช้อปปิ้ง",
      type: "EXPENSE",
      icon: "ShoppingBag",
      color: "#ec4899",
      isActive: true,
    },
    {
      id: "cat-exp-entertain",
      userId: null,
      name: "บันเทิง/สตรีมมิ่ง",
      type: "EXPENSE",
      icon: "Tv",
      color: "#a855f7",
      isActive: true,
    },
    {
      id: "cat-exp-health",
      userId: null,
      name: "สุขภาพ",
      type: "EXPENSE",
      icon: "HeartPulse",
      color: "#14b8a6",
      isActive: true,
    },
    {
      id: "cat-exp-other",
      userId: null,
      name: "อื่นๆ",
      type: "EXPENSE",
      icon: "MoreHorizontal",
      color: "#64748b",
      isActive: true,
    },
  ];

  const wallets: MockWallet[] = [
    {
      id: "wallet-admin-cash",
      userId: "user-admin-1",
      name: "เงินสด",
      initialBalance: "3500.00",
      isActive: true,
    },
    {
      id: "wallet-admin-bank",
      userId: "user-admin-1",
      name: "บัญชีธนาคาร",
      initialBalance: "45000.00",
      isActive: true,
    },
    {
      id: "wallet-admin-ewallet",
      userId: "user-admin-1",
      name: "e-Wallet",
      initialBalance: "2400.00",
      isActive: true,
    },
    {
      id: "wallet-member-cash",
      userId: "user-member-1",
      name: "เงินสด",
      initialBalance: "2000.00",
      isActive: true,
    },
    {
      id: "wallet-member-bank",
      userId: "user-member-1",
      name: "บัญชีธนาคาร",
      initialBalance: "28000.00",
      isActive: true,
    },
  ];

  // Generate ~50 realistic transactions across the last 6 months for user-admin-1
  const transactions: MockTransaction[] = [];
  let txCounter = 1;

  const pushTx = (
    userId: string,
    categoryId: string,
    walletId: string,
    type: TransactionType,
    amount: string,
    note: string,
    dateIso: string
  ) => {
    transactions.push({
      id: `tx-${String(txCounter++).padStart(3, "0")}`,
      userId,
      categoryId,
      walletId,
      type,
      amount,
      note,
      transactionDate: dateIso,
      createdAt: dateIso,
      updatedAt: dateIso,
    });
  };

  for (let m = 5; m >= 0; m--) {
    const monthBase = now.subtract(m, "month");
    const safeDay = (d: number) => {
      const target = monthBase.date(Math.min(d, monthBase.daysInMonth()));
      return target.isAfter(now) ? now : target;
    };

    // Monthly salary
    pushTx(
      "user-admin-1",
      "cat-inc-salary",
      "wallet-admin-bank",
      "INCOME",
      "45000.00",
      "เงินเดือนประจำเดือน",
      safeDay(1).hour(9).minute(0).toISOString()
    );

    // Freelance income on some months
    if (m % 2 === 0) {
      pushTx(
        "user-admin-1",
        "cat-inc-freelance",
        "wallet-admin-bank",
        "INCOME",
        "8500.00",
        "ค่าทำเว็บฟรีแลนซ์",
        safeDay(14).hour(16).minute(30).toISOString()
      );
    }

    // Rent / bills
    pushTx(
      "user-admin-1",
      "cat-exp-bills",
      "wallet-admin-bank",
      "EXPENSE",
      "9500.00",
      "ค่าเช่าห้อง + ค่าน้ำค่าไฟ",
      safeDay(3).hour(10).minute(15).toISOString()
    );

    // Food items
    pushTx(
      "user-admin-1",
      "cat-exp-food",
      "wallet-admin-ewallet",
      "EXPENSE",
      m === 0 ? "3200.00" : "2400.00",
      "ซื้อของสดและอาหารเข้าบ้าน",
      safeDay(5).hour(18).minute(20).toISOString()
    );
    pushTx(
      "user-admin-1",
      "cat-exp-food",
      "wallet-admin-cash",
      "EXPENSE",
      m === 0 ? "2150.00" : "1800.00",
      "กินข้าวกับเพื่อนและกาแฟ",
      safeDay(11).hour(12).minute(45).toISOString()
    );

    // Transport
    pushTx(
      "user-admin-1",
      "cat-exp-transport",
      "wallet-admin-ewallet",
      "EXPENSE",
      "1450.00",
      "เติมน้ำมัน / ค่าทางด่วน / BTS",
      safeDay(8).hour(8).minute(30).toISOString()
    );

    // Shopping (current month exceeds budget for testing)
    pushTx(
      "user-admin-1",
      "cat-exp-shopping",
      "wallet-admin-bank",
      "EXPENSE",
      m === 0 ? "4600.00" : "2200.00",
      m === 0 ? "ซื้อหูฟังและของใช้โต๊ะทำงาน" : "ซื้อของใช้ส่วนตัว",
      safeDay(15).hour(20).minute(10).toISOString()
    );

    // Entertainment
    pushTx(
      "user-admin-1",
      "cat-exp-entertain",
      "wallet-admin-ewallet",
      "EXPENSE",
      "690.00",
      "ดูหนัง + สตรีมมิ่งรายเดือน",
      safeDay(19).hour(19).minute(0).toISOString()
    );

    // Transfer between wallets
    if (m <= 2) {
      pushTx(
        "user-admin-1",
        "cat-exp-other",
        "wallet-admin-bank",
        "TRANSFER",
        "3000.00",
        "โอนเข้า e-Wallet ใช้จ่ายรายสัปดาห์",
        safeDay(6).hour(9).minute(15).toISOString()
      );
    }
  }

  // Extra current-month transactions for user-admin-1 so daily chart & top 5 look rich
  pushTx(
    "user-admin-1",
    "cat-exp-food",
    "wallet-admin-cash",
    "EXPENSE",
    "185.00",
    "กะเพราหมูกรอบ + ชาเย็น",
    now.subtract(1, "day").hour(12).minute(15).toISOString()
  );
  pushTx(
    "user-admin-1",
    "cat-exp-health",
    "wallet-admin-bank",
    "EXPENSE",
    "1200.00",
    "ค่าฟิตเนสรายเดือน",
    now.subtract(2, "day").hour(17).minute(30).toISOString()
  );
  pushTx(
    "user-admin-1",
    "cat-exp-food",
    "wallet-admin-ewallet",
    "EXPENSE",
    "95.00",
    "อเมริกาโน่เย็น",
    now.hour(9).minute(30).toISOString()
  );

  // Sample transactions for user-member-1
  pushTx(
    "user-member-1",
    "cat-inc-salary",
    "wallet-member-bank",
    "INCOME",
    "32000.00",
    "เงินเดือน",
    now.startOf("month").add(1, "day").toISOString()
  );
  pushTx(
    "user-member-1",
    "cat-exp-food",
    "wallet-member-cash",
    "EXPENSE",
    "650.00",
    "ชาบูกับเพื่อน",
    now.subtract(1, "day").toISOString()
  );

  // MonthlyBudgets for current month:
  // - food: spent ~5,630 / 6,500 (~86.6% -> triggers 80% warning)
  // - shopping: spent 4,600 / 4,000 (115% -> triggers 100% alert)
  // - transport: spent 1,450 / 3,000 (~48% -> normal)
  const monthlyBudgets: MockMonthlyBudget[] = [
    {
      id: "budget-1",
      userId: "user-admin-1",
      categoryId: "cat-exp-food",
      monthYear: currentMonthYear,
      limitAmount: "6500.00",
      alerted80At: now.subtract(1, "day").toISOString(),
      alerted100At: null,
    },
    {
      id: "budget-2",
      userId: "user-admin-1",
      categoryId: "cat-exp-shopping",
      monthYear: currentMonthYear,
      limitAmount: "4000.00",
      alerted80At: now.subtract(3, "day").toISOString(),
      alerted100At: now.subtract(2, "day").toISOString(),
    },
    {
      id: "budget-3",
      userId: "user-admin-1",
      categoryId: "cat-exp-transport",
      monthYear: currentMonthYear,
      limitAmount: "3000.00",
      alerted80At: null,
      alerted100At: null,
    },
  ];

  // Subscriptions: ensure at least 2 are due in 1-3 days from now
  const dueSoon1 = now.add(1, "day").date();
  const dueSoon2 = now.add(3, "day").date();

  const subscriptions: MockSubscription[] = [
    {
      id: "sub-1",
      userId: "user-admin-1",
      name: "Netflix Premium",
      amount: "419.00",
      dueDay: dueSoon1,
      categoryId: "cat-exp-entertain",
      isActive: true,
      lastNotifiedMonth: null,
    },
    {
      id: "sub-2",
      userId: "user-admin-1",
      name: "Spotify Duo",
      amount: "189.00",
      dueDay: dueSoon2,
      categoryId: "cat-exp-entertain",
      isActive: true,
      lastNotifiedMonth: null,
    },
    {
      id: "sub-3",
      userId: "user-admin-1",
      name: "อินเทอร์เน็ตบ้าน AIS Fibre",
      amount: "599.00",
      dueDay: 15,
      categoryId: "cat-exp-bills",
      isActive: true,
      lastNotifiedMonth: null,
    },
    {
      id: "sub-4",
      userId: "user-admin-1",
      name: "iCloud+ 200GB",
      amount: "99.00",
      dueDay: 22,
      categoryId: "cat-exp-other",
      isActive: true,
      lastNotifiedMonth: null,
    },
  ];

  const notes: MockNote[] = [
    {
      id: "note-1",
      userId: "user-admin-1",
      title: "เป้าหมายการออมปีนี้",
      content:
        "- เก็บเงินสำรองฉุกเฉินให้ครบ 6 เดือน\n- แบ่งลงทุน DCA กองทุนดัชนีเดือนละ 5,000 บาท\n- ลดค่ากาแฟนอกบ้านเหลือไม่เกินสัปดาห์ละ 3 แก้ว",
      tags: ["การเงิน", "เป้าหมาย"],
      color: "amber",
      isPinned: true,
      isArchived: false,
      createdAt: now.subtract(20, "day").toISOString(),
      updatedAt: now.subtract(2, "day").toISOString(),
    },
    {
      id: "note-2",
      userId: "user-admin-1",
      title: "รายการของต้องซื้อเข้าบ้าน",
      content: "1. น้ำยาล้างจาน\n2. กระดาษทิชชู่\n3. กาแฟเมล็ดคั่วกลาง\n4. นมโอ๊ต",
      tags: ["ซื้อของ", "บ้าน"],
      color: "emerald",
      isPinned: true,
      isArchived: false,
      createdAt: now.subtract(5, "day").toISOString(),
      updatedAt: now.subtract(1, "day").toISOString(),
    },
    {
      id: "note-3",
      userId: "user-admin-1",
      title: "ไอเดียทริปเชียงใหม่กับเพื่อน",
      content:
        "พักแถวนิมมาน 2 คืน เช่ารถขับขึ้นม่อนแจ่ม แวะคาเฟ่แถวแม่ริม หารค่าที่พักกัน 4 คน",
      tags: ["ท่องเที่ยว", "เพื่อน"],
      color: "sky",
      isPinned: false,
      isArchived: false,
      createdAt: now.subtract(12, "day").toISOString(),
      updatedAt: now.subtract(10, "day").toISOString(),
    },
    {
      id: "note-4",
      userId: "user-admin-1",
      title: "รหัส Wi-Fi และข้อมูลคอนโด",
      content: "นิติบุคคลเปิด 08:30 - 17:30 น. เบอร์ติดต่อ 02-xxx-xxxx",
      tags: ["บ้าน"],
      color: null,
      isPinned: false,
      isArchived: false,
      createdAt: now.subtract(40, "day").toISOString(),
      updatedAt: now.subtract(40, "day").toISOString(),
    },
    {
      id: "note-5",
      userId: "user-admin-1",
      title: "เช็กลิสต์ยื่นภาษี (เก็บเข้าคลังแล้ว)",
      content: "เตรียมหนังสือรับรองหัก ณ ที่จ่าย 50 ทวิ และใบเสร็จลดหย่อน Easy E-Receipt",
      tags: ["ภาษี", "การเงิน"],
      color: "violet",
      isPinned: false,
      isArchived: true,
      createdAt: now.subtract(90, "day").toISOString(),
      updatedAt: now.subtract(60, "day").toISOString(),
    },
  ];

  const notificationLogs: MockNotificationLog[] = [
    {
      id: "notif-1",
      userId: "user-admin-1",
      type: "BUDGET_ALERT_100",
      channel: "LINE",
      referenceKey: `budget-2:${currentMonthYear}:100`,
      sentAt: now.subtract(2, "day").toISOString(),
    },
  ];

  const sentMessages: MockLineMessage[] = [
    {
      id: "msg-1",
      toUserId: "user-admin-1",
      kind: "PUSH",
      text: "แจ้งเตือนงบประมาณ: หมวด ช้อปปิ้ง ใช้จ่ายเกิน 100% ของงบเดือนนี้แล้ว (฿4,600.00 / ฿4,000.00)",
      createdAt: now.subtract(2, "day").toISOString(),
    },
  ];

  const savingEntries: MockSavingEntry[] = [];
  for (let m = 5; m >= 0; m--) {
    const monthBase = now.subtract(m, "month");
    const my = monthBase.format("YYYY-MM");
    const dIso = monthBase.date(Math.min(2, monthBase.daysInMonth())).toISOString();
    savingEntries.push({
      id: `sav-${m}-1`,
      userId: "user-admin-1",
      monthYear: my,
      title: "ออมประจำเดือน (บัญชีออมทรัพย์)",
      amount: m === 0 ? "8000.00" : "7000.00",
      note: "หักเก็บทันทีหลังเงินเดือนออก",
      savedDate: dIso,
      createdAt: dIso,
      updatedAt: dIso,
    });
    if (m % 2 === 0) {
      savingEntries.push({
        id: `sav-${m}-2`,
        userId: "user-admin-1",
        monthYear: my,
        title: "DCA กองทุนดัชนี",
        amount: "3000.00",
        note: "ลงทุนระยะยาว",
        savedDate: dIso,
        createdAt: dIso,
        updatedAt: dIso,
      });
    }
  }

  const bankCatalog: MockBankCatalog[] = [
    {
      id: "bank-kbank",
      name: "KBank (กสิกรไทย)",
      color: "#138f2d",
      logoUrl: null,
      isActive: true,
      sortOrder: 0,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
    {
      id: "bank-scb",
      name: "SCB (ไทยพาณิชย์)",
      color: "#4e2a84",
      logoUrl: null,
      isActive: true,
      sortOrder: 1,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
    {
      id: "bank-cash",
      name: "เงินสด",
      color: "#10b981",
      logoUrl: null,
      isActive: true,
      sortOrder: 2,
      createdAt: isoNow,
      updatedAt: isoNow,
    },
  ];

  return {
    users,
    inviteCodes,
    categories,
    bankCatalog,
    wallets,
    transactions,
    monthlyBudgets,
    subscriptions,
    notes,
    savingEntries,
    notificationLogs,
    sentMessages,
  };
}

export function getMockStore(): MockStore {
  if (!globalThis.__lifeHubMockStore) {
    globalThis.__lifeHubMockStore = createInitialMockStore();
  }
  return globalThis.__lifeHubMockStore;
}

export function resetMockStore(): MockStore {
  globalThis.__lifeHubMockStore = createInitialMockStore();
  return globalThis.__lifeHubMockStore;
}
