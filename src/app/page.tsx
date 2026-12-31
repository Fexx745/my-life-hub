import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/modules/auth";

async function HomeRedirect({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<Record<string, string | string[] | undefined>>;
}): Promise<React.ReactNode> {
  const [user, params] = await Promise.all([
    getSessionUser(),
    searchParamsPromise,
  ]);

  if (!user || user.status === "BANNED") {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (typeof v === "string") qs.set(k, v);
      else if (Array.isArray(v)) v.forEach((item) => qs.append(k, item));
    }
    const queryStr = qs.toString();
    redirect(queryStr ? `/login?${queryStr}` : "/login");
  }

  if (user.status === "PENDING") {
    redirect("/pending");
  }

  redirect("/dashboard");
  return null;
}

export default function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
          กำลังโหลด...
        </div>
      }
    >
      <HomeRedirect searchParamsPromise={searchParams} />
    </Suspense>
  );
}
