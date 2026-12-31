import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/modules/auth";
import { AdminUsersClient } from "@/components/admin/admin-users-client";

async function AdminUsersGuard() {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") {
    redirect("/dashboard");
  }
  return <AdminUsersClient />;
}

export default function AdminUsersPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-muted-foreground">
          กำลังตรวจสอบสิทธิ์ผู้ดูแลระบบ...
        </div>
      }
    >
      <AdminUsersGuard />
    </Suspense>
  );
}
