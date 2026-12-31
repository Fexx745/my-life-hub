import { Suspense } from "react";
import { redirect } from "next/navigation";
import { isMockMode } from "@/lib/env";
import { getSessionUser } from "@/modules/auth";
import { LoginClient } from "@/components/auth/login-client";

async function LoginContent() {
  const user = await getSessionUser();
  if (user && user.status === "ACTIVE") {
    redirect("/dashboard");
  }
  if (user && user.status === "PENDING") {
    redirect("/pending");
  }

  return (
    <LoginClient
      isMockMode={isMockMode()}
      liffId={process.env.NEXT_PUBLIC_LIFF_ID}
    />
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
          กำลังโหลดหน้าเข้าสู่ระบบ...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
