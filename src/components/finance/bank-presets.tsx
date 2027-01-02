"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface BankPreset {
  code: string;
  name: string;
  color: string;
}

export const BANK_PRESETS: BankPreset[] = [
  { code: "KBANK", name: "KBank (กสิกรไทย)", color: "#138f2d" },
  { code: "SCB", name: "SCB (ไทยพาณิชย์)", color: "#4e2a84" },
  { code: "KTB", name: "กรุงไทย (KTB)", color: "#1ba5e1" },
  { code: "BBL", name: "กรุงเทพ (BBL)", color: "#1e4598" },
  { code: "BAY", name: "กรุงศรี (BAY)", color: "#d97706" },
  { code: "TTB", name: "ttb (ทหารไทยธนชาต)", color: "#0056ff" },
  { code: "GSB", name: "ออมสิน (GSB)", color: "#eb198d" },
  { code: "TMN", name: "TrueMoney Wallet", color: "#ff6c00" },
  { code: "CASH", name: "เงินสด", color: "#10b981" },
];

export function guessBankColor(name: string, explicitColor?: string | null): string {
  if (explicitColor) return explicitColor;
  const lower = name.toLowerCase();
  if (lower.includes("kbank") || lower.includes("กสิกร")) return "#138f2d";
  if (lower.includes("scb") || lower.includes("ไทยพาณิชย์")) return "#4e2a84";
  if (lower.includes("ktb") || lower.includes("กรุงไทย")) return "#1ba5e1";
  if (lower.includes("bbl") || lower.includes("กรุงเทพ")) return "#1e4598";
  if (lower.includes("bay") || lower.includes("กรุงศรี")) return "#d97706";
  if (lower.includes("ttb")) return "#0056ff";
  if (lower.includes("gsb") || lower.includes("ออมสิน")) return "#eb198d";
  if (lower.includes("true")) return "#ff6c00";
  if (lower.includes("เงินสด") || lower.includes("cash")) return "#10b981";
  return "#475569";
}

function getShortLabel(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes("kbank") || lower.includes("กสิกร")) return "KB";
  if (lower.includes("scb") || lower.includes("ไทยพาณิชย์")) return "SCB";
  if (lower.includes("ktb") || lower.includes("กรุงไทย")) return "KTB";
  if (lower.includes("bbl") || lower.includes("กรุงเทพ")) return "BBL";
  if (lower.includes("bay") || lower.includes("กรุงศรี")) return "BAY";
  if (lower.includes("ttb")) return "ttb";
  if (lower.includes("gsb") || lower.includes("ออมสิน")) return "GSB";
  if (lower.includes("true")) return "TM";
  if (lower.includes("เงินสด") || lower.includes("cash")) return "฿";
  return name.trim().slice(0, 2).toUpperCase() || "W";
}

export function WalletAvatar({
  name,
  color,
  logoUrl,
  size = "md",
  className,
}: {
  name: string;
  color?: string | null;
  logoUrl?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const sizeClass =
    size === "sm"
      ? "size-5 text-[7px]"
      : size === "lg"
        ? "size-11 text-xs"
        : "size-8 text-[10px]";

  if (logoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logoUrl}
        alt={name}
        className={cn(
          "rounded-lg object-cover border border-border bg-white shrink-0",
          sizeClass,
          className
        )}
      />
    );
  }

  return (
    <span
      className={cn(
        "rounded-lg flex items-center justify-center font-bold text-white shrink-0 select-none overflow-hidden leading-none tracking-tighter",
        sizeClass,
        className
      )}
      style={{ backgroundColor: guessBankColor(name, color) }}
    >
      {getShortLabel(name)}
    </span>
  );
}

/**
 * Compresses & resizes an uploaded image file to a crisp 96x96 PNG data URL
 * so it stores cleanly in PostgreSQL without needing S3/Blob storage.
 */
export function compressLogoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("ไม่สามารถอ่านไฟล์รูปได้"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("ไฟล์นี้ไม่ใช่รูปภาพที่รองรับ"));
      img.onload = () => {
        const size = 96;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas ไม่พร้อมใช้งาน"));
          return;
        }
        // Center-crop square
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL("image/png"));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
