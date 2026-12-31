import { Suspense } from "react";
import { redirect } from "next/navigation";
import { isMockMode } from "@/lib/env";
import { getSessionUser } from "@/modules/auth";
import { SessionProvider } from "@/components/providers/session-provider";
import { AppShell } from "@/components/layout/app-shell";

async function AuthenticatedLayoutInner({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (user.status === "PENDING") {
    redirect("/pending");
  }
  if (user.status === "BANNED") {
    redirect("/login");
  }

  return (
    <SessionProvider initialUser={user} isMockMode={isMockMode()}>
      <AppShell>{children}</AppShell>
    </SessionProvider>
  );
}

export default function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
          กำลังโหลดข้อมูลผู้ใช้...
        </div>
      }
    >
      <AuthenticatedLayoutInner>{children}</AuthenticatedLayoutInner>
    </Suspense>
  );
}
