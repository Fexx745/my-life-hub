"use client";

import * as React from "react";
import type { UserRecord } from "@/modules/auth/auth.types";

interface SessionContextValue {
  user: UserRecord | null;
  isMockMode: boolean;
  setUser: React.Dispatch<React.SetStateAction<UserRecord | null>>;
  refreshSession: () => Promise<void>;
}

const SessionContext = React.createContext<SessionContextValue | undefined>(
  undefined
);

export function SessionProvider({
  initialUser,
  isMockMode,
  children,
}: {
  initialUser: UserRecord | null;
  isMockMode: boolean;
  children: React.ReactNode;
}) {
  const [user, setUser] = React.useState<UserRecord | null>(initialUser);

  const refreshSession = React.useCallback(async () => {
    const res = await fetch("/api/auth/session", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { user: UserRecord | null };
      setUser(data.user);
    }
  }, []);

  const value = React.useMemo(
    () => ({ user, isMockMode, setUser, refreshSession }),
    [user, isMockMode, refreshSession]
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = React.useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession ต้องถูกเรียกภายใน SessionProvider");
  }
  return ctx;
}
