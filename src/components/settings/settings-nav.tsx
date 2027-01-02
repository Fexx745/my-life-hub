"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Landmark, Settings, Tags } from "lucide-react";
import { cn } from "@/lib/utils";

const SETTINGS_TABS = [
  { href: "/settings", label: "ทั่วไป", icon: Settings, exact: true },
  { href: "/settings/wallets", label: "บัญชีธนาคาร", icon: Landmark },
  { href: "/settings/categories", label: "หมวดหมู่", icon: Tags },
];

export function SettingsNav() {
  const pathname = usePathname();

  return (
    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
      {SETTINGS_TABS.map((tab) => {
        const Icon = tab.icon;
        const active = tab.exact
          ? pathname === tab.href
          : pathname === tab.href || pathname.startsWith(`${tab.href}/`);

        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors shrink-0",
              active
                ? "border-primary bg-primary/10 text-primary"
                : "border-border bg-card text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            )}
          >
            <Icon className="size-3.5" />
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
