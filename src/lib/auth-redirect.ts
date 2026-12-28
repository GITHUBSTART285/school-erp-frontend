import type { AuthUser } from "@/types/rbac/rbac.types";

/**
 * Centralized post-login destination resolver for all 12 documented roles.
 * Currently returns `/dashboard` as the temporary default for every
 * authenticated user until role-specific landing routes are implemented.
 */
export function getPostLoginRoute(user: AuthUser | null): string {
  if (!user || user.roles.length === 0) {
    return "/login";
  }

  return "/dashboard";
}
