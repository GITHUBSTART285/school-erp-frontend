"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { AuthUser } from "@/types/rbac/rbac.types";

type RbacContextValue = {
  user: AuthUser | null;
};

const RbacContext = createContext<RbacContextValue>({ user: null });

export function RbacProvider({
  user,
  children,
}: {
  user: AuthUser | null;
  children: ReactNode;
}) {
  const value = useMemo<RbacContextValue>(() => ({ user }), [user]);

  return (
    <RbacContext.Provider value={value}>{children}</RbacContext.Provider>
  );
}

export function useRbacContext(): RbacContextValue {
  return useContext(RbacContext);
}
