import { Suspense } from "react";
import { redirect } from "next/navigation";
import { isMockMode } from "@/lib/env";
import { getSessionUser } from "@/modules/auth";
import { PendingClient } from "@/components/auth/pending-client";

async function PendingContent() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (user.status === "ACTIVE") {
    redirect("/dashboard");
  }
  if (user.status === "BANNED") {
    redirect("/login");
  }

  return (
    <PendingClient
      displayName={user.displayName}
      isMockMode={isMockMode()}
    />
  );
}

export default function PendingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
          กำลังตรวจสอบสถานะบัญชี...
        </div>
      }
    >
      <PendingContent />
    </Suspense>
  );
}
