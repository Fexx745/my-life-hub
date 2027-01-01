"use client";

import * as React from "react";
import {
  ArrowLeftRight,
  Baby,
  Banknote,
  Bike,
  BookOpen,
  Briefcase,
  Building2,
  Bus,
  Cake,
  Camera,
  Car,
  Coffee,
  Coins,
  CreditCard,
  Dumbbell,
  Film,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  HandCoins,
  Heart,
  HeartPulse,
  Home,
  Laptop,
  MoreHorizontal,
  Music,
  Package,
  PawPrint,
  PiggyBank,
  Pill,
  Pizza,
  Plane,
  Receipt,
  Shirt,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Star,
  Tag,
  Train,
  TrendingUp,
  Tv,
  User,
  Users,
  Utensils,
  Wallet,
  Wifi,
  Wine,
  Wrench,
  Zap,
} from "lucide-react";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  // People & Social
  User,
  Users,
  Heart,
  Baby,
  // Finance & Money
  HandCoins,
  Banknote,
  Coins,
  CreditCard,
  PiggyBank,
  Wallet,
  Receipt,
  TrendingUp,
  Briefcase,
  Building2,
  // Food & Drinks
  Utensils,
  Coffee,
  Pizza,
  Cake,
  Wine,
  // Transport & Travel
  Car,
  Fuel,
  Bus,
  Train,
  Plane,
  Bike,
  // Home & Bills
  Home,
  Zap,
  Wifi,
  Wrench,
  // Shopping & Lifestyle
  ShoppingBag,
  Shirt,
  Package,
  Gift,
  Sparkles,
  Star,
  Tag,
  // Entertainment & Hobbies
  Tv,
  Gamepad2,
  Music,
  Film,
  Camera,
  PawPrint,
  // Health & Education
  HeartPulse,
  Pill,
  Dumbbell,
  BookOpen,
  GraduationCap,
  // Tech & Other
  Laptop,
  Smartphone,
  ArrowLeftRight,
  MoreHorizontal,
};

export const CATEGORY_ICON_LIST = Object.keys(ICON_MAP);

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
