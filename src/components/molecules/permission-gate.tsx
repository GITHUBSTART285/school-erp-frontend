"use client";

import type { ReactNode } from "react";
import {
  useAllPermissions,
  useAnyPermission,
  usePermission,
} from "@/hooks/use-permission";
import type { PermissionId } from "@/types/rbac/rbac.types";

type PermissionGateProps = {
  children: ReactNode;
  fallback?: ReactNode;
} & (
  | { permission: PermissionId; anyOf?: never; allOf?: never }
  | { permission?: never; anyOf: readonly PermissionId[]; allOf?: never }
  | { permission?: never; anyOf?: never; allOf: readonly PermissionId[] }
);

/**
 * Declarative UI visibility gate.
 * Hiding UI controls is not security by itself — server/backend must enforce the same rules.
 */
export function PermissionGate({
  permission,
  anyOf,
  allOf,
  fallback = null,
  children,
}: PermissionGateProps) {
  const singleAllowed = usePermission(permission ?? "users:register");
  const anyAllowed = useAnyPermission(anyOf ?? []);
  const allAllowed = useAllPermissions(allOf ?? []);

  let allowed = false;
  if (permission !== undefined) {
    allowed = singleAllowed;
  } else if (anyOf !== undefined) {
    allowed = anyAllowed;
  } else if (allOf !== undefined) {
    allowed = allAllowed;
  }

  return allowed ? <>{children}</> : <>{fallback}</>;
}
