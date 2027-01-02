"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  LayoutDashboard,
  ArrowLeftRight,
  PiggyBank,
  StickyNote,
  CalendarClock,
  Settings,
  ShieldCheck,
  MessageSquareCode,
  Users,
  Plus,
  LogOut,
  Moon,
  Sun,
  FlaskConical,
  Wallet,
  ChevronDown,
  Landmark,
  Tags,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { APP_VERSION_LABEL } from "@/lib/app-version";
import { useSession } from "@/components/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { QuickAddDrawer } from "@/components/finance/quick-add-drawer";

interface NavSubItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  moduleKey?: string;
  adminOnly?: boolean;
  mockOnly?: boolean;
  children?: NavSubItem[];
}

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "ภาพรวม", icon: LayoutDashboard, moduleKey: "finance" },
  { href: "/transactions", label: "รายการ", icon: ArrowLeftRight, moduleKey: "finance" },
  { href: "/savings", label: "เงินเก็บ", icon: PiggyBank, moduleKey: "savings" },
  { href: "/notes", label: "โน้ต", icon: StickyNote, moduleKey: "notes" },
  {
    href: "/subscriptions",
    label: "รายเดือน",
    icon: CalendarClock,
    moduleKey: "subscriptions",
  },
  { href: "/split", label: "หารบิล", icon: Users },
  {
    href: "/settings",
    label: "ตั้งค่า",
    icon: Settings,
    children: [
      { href: "/settings", label: "ทั่วไป", icon: Settings, exact: true },
      { href: "/settings/wallets", label: "บัญชีธนาคาร", icon: Landmark },
      { href: "/settings/categories", label: "หมวดหมู่", icon: Tags },
    ],
  },
  { href: "/admin/users", label: "จัดการผู้ใช้", icon: ShieldCheck, adminOnly: true },
  { href: "/admin/banks", label: "จัดการธนาคาร", icon: Landmark, adminOnly: true },
  {
    href: "/dev/line-preview",
    label: "LINE Mock",
    icon: MessageSquareCode,
    mockOnly: true,
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isMockMode } = useSession();
  const { resolvedTheme, setTheme } = useTheme();
  const [quickAddOpen, setQuickAddOpen] = React.useState(false);
  const [settingsOpen, setSettingsOpen] = React.useState(() =>
    pathname.startsWith("/settings")
  );

  React.useEffect(() => {
    if (pathname.startsWith("/settings")) {
      setSettingsOpen(true);
    }
  }, [pathname]);

  const visibleNavItems = React.useMemo(() => {
    const enabled = user?.enabledModules ?? [
      "finance",
      "savings",
      "notes",
      "subscriptions",
    ];
    return NAV_ITEMS.filter((item) => {
      if (item.adminOnly && user?.role !== "ADMIN") return false;
      if (item.mockOnly && !isMockMode) return false;
      if (item.moduleKey === "savings") {
        return enabled.includes("savings") || enabled.includes("finance");
      }
      if (item.moduleKey && !enabled.includes(item.moduleKey)) return false;
      return true;
    });
  }, [user, isMockMode]);

  const mobileNavItems = React.useMemo(
    () => visibleNavItems.filter((i) => !i.adminOnly && !i.mockOnly).slice(0, 4),
    [visibleNavItems]
  );

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    toast.success("ออกจากระบบเรียบร้อยแล้ว");
    window.location.assign("/login?loggedOut=1");
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-border bg-sidebar">
        <div className="flex items-center justify-between px-5 h-16 border-b border-sidebar-border">
          <Link href="/dashboard" className="flex items-center gap-2.5 font-semibold">
            <div className="size-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
              <Wallet className="size-4" />
            </div>
            <span className="text-base tracking-tight">My Life Hub</span>
          </Link>
          {isMockMode && (
            <Badge variant="secondary" className="gap-1 text-[11px]">
              <FlaskConical className="size-3" />
              โหมด Mock
            </Badge>
          )}
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            if (item.children && item.children.length > 0) {
              return (
                <div key={item.href} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => setSettingsOpen((prev) => !prev)}
                    className={cn(
                      "w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                      active
                        ? "bg-sidebar-accent/70 text-sidebar-accent-foreground"
                        : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="size-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    <ChevronDown
                      className={cn(
                        "size-4 shrink-0 transition-transform",
                        settingsOpen && "rotate-180"
                      )}
                    />
                  </button>

                  {settingsOpen && (
                    <div className="pl-4 space-y-0.5 border-l border-sidebar-border ml-5">
                      {item.children.map((sub) => {
                        const SubIcon = sub.icon;
                        const subActive = sub.exact
                          ? pathname === sub.href
                          : pathname === sub.href ||
                            pathname.startsWith(`${sub.href}/`);
                        return (
                          <Link
                            key={sub.href}
                            href={sub.href}
                            className={cn(
                              "flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors",
                              subActive
                                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                                : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                            )}
                          >
                            <SubIcon className="size-3.5 shrink-0" />
                            <span>{sub.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                )}
              >
                <Icon className="size-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-sidebar-border space-y-2">
          <Button
            className="w-full gap-2"
            onClick={() => setQuickAddOpen(true)}
          >
            <Plus className="size-4" />
            จดรายการด่วน
          </Button>

          <QuickAddDrawer
            open={quickAddOpen}
            onOpenChange={setQuickAddOpen}
          />

          <div className="flex items-center justify-between px-2 pt-2">
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">
                {user?.displayName ?? "ผู้ใช้งาน"}
              </p>
              <p className="text-xs text-muted-foreground">
                {user?.role === "ADMIN" ? "ผู้ดูแลระบบ" : "สมาชิก"}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                aria-label="สลับธีมสี"
                onClick={() =>
                  setTheme(resolvedTheme === "dark" ? "light" : "dark")
                }
              >
                <Sun className="size-4 hidden dark:block" />
                <Moon className="size-4 block dark:hidden" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="ออกจากระบบ"
                onClick={handleLogout}
              >
                <LogOut className="size-4" />
              </Button>
            </div>
          </div>

          <div className="px-2 pt-1 text-[11px] text-muted-foreground/70 tabular-nums">
            My Life Hub • {APP_VERSION_LABEL}
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 h-14 border-b border-border bg-background/95 backdrop-blur">
        <Link href="/dashboard" className="flex items-center gap-2 font-semibold">
          <div className="size-7 rounded-md bg-primary text-primary-foreground flex items-center justify-center">
            <Wallet className="size-3.5" />
          </div>
          <span className="text-sm">My Life Hub</span>
        </Link>
        <div className="flex items-center gap-1.5">
          {isMockMode && (
            <Badge variant="secondary" className="gap-1 text-[10px]">
              <FlaskConical className="size-3" />
              โหมด Mock
            </Badge>
          )}
          {user?.role === "ADMIN" && (
            <>
              <Link
                href="/admin/users"
                aria-label="จัดการผู้ใช้"
                className={cn(
                  "inline-flex items-center justify-center size-8 rounded-md hover:bg-accent hover:text-accent-foreground transition-colors",
                  pathname === "/admin/users" && "bg-accent text-accent-foreground"
                )}
              >
                <ShieldCheck className="size-4" />
              </Link>
              <Link
                href="/admin/banks"
                aria-label="จัดการธนาคาร"
                className={cn(
                  "inline-flex items-center justify-center size-8 rounded-md hover:bg-accent hover:text-accent-foreground transition-colors",
                  pathname === "/admin/banks" && "bg-accent text-accent-foreground"
                )}
              >
                <Landmark className="size-4" />
              </Link>
            </>
          )}
          <Link
            href="/split"
            aria-label="หารบิลทริป"
            className={cn(
              "inline-flex items-center justify-center size-8 rounded-md hover:bg-accent hover:text-accent-foreground transition-colors",
              pathname === "/split" && "bg-accent text-accent-foreground"
            )}
          >
            <Users className="size-4" />
          </Link>
          <Link
            href="/settings"
            aria-label="ตั้งค่า"
            className={cn(
              "inline-flex items-center justify-center size-8 rounded-md hover:bg-accent hover:text-accent-foreground transition-colors",
              pathname === "/settings" && "bg-accent text-accent-foreground"
            )}
          >
            <Settings className="size-4" />
          </Link>
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label="สลับธีมสี"
            onClick={() =>
              setTheme(resolvedTheme === "dark" ? "light" : "dark")
            }
          >
            <Sun className="size-4 hidden dark:block" />
            <Moon className="size-4 block dark:hidden" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label="ออกจากระบบ"
            onClick={handleLogout}
          >
            <LogOut className="size-4" />
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 md:pl-64 pb-20 md:pb-8">
        <div className="mx-auto w-full max-w-5xl p-4 md:p-6">{children}</div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-border bg-background/95 backdrop-blur">
        <div className="grid grid-cols-5 items-center h-16 px-1">
          {mobileNavItems.slice(0, 2).map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 text-[11px]",
                  active ? "text-primary font-medium" : "text-muted-foreground"
                )}
              >
                <Icon className="size-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <div className="flex items-center justify-center">
            <Button
              size="icon"
              className="size-11 rounded-full shadow-md"
              aria-label="จดรายการด่วน"
              onClick={() => setQuickAddOpen(true)}
            >
              <Plus className="size-5" />
            </Button>
          </div>

          {mobileNavItems.slice(2, 4).map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 text-[11px]",
                  active ? "text-primary font-medium" : "text-muted-foreground"
                )}
              >
                <Icon className="size-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
