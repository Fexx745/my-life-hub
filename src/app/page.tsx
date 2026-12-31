import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/modules/auth";

async function HomeRedirect(): Promise<React.ReactNode> {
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
  redirect("/dashboard");
  return null;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
          กำลังโหลด...
        </div>
      }
    >
      <HomeRedirect />
    </Suspense>
  );
}
