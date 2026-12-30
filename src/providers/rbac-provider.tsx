"use client";

import { createContext, useContext, type ReactNode } from "react";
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
  return (
    <RbacContext.Provider value={{ user }}>{children}</RbacContext.Provider>
  );
}

export function useRbacContext(): RbacContextValue {
  return useContext(RbacContext);
}
