"use client";

import * as React from "react";
import {
  Briefcase,
  Sparkles,
  Gift,
  Utensils,
  Car,
  Home,
  ShoppingBag,
  Tv,
  HeartPulse,
  MoreHorizontal,
  ArrowLeftRight,
} from "lucide-react";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Briefcase,
  Sparkles,
  Gift,
  Utensils,
  Car,
  Home,
  ShoppingBag,
  Tv,
  HeartPulse,
  MoreHorizontal,
  ArrowLeftRight,
};

export function CategoryIcon({
  name,
  className = "size-4",
}: {
  name: string;
  className?: string;
}) {
  const Icon = ICON_MAP[name] ?? MoreHorizontal;
  return <Icon className={className} />;
}
