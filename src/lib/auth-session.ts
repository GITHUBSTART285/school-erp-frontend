import type { AuthUser } from "@/types/rbac/rbac.types";

/**
 * Single server-side swap point for retrieving the authenticated user.
 *
 * - Development (`NODE_ENV === "development"`): reads the temporary development-only
 *   HttpOnly session cookie via `dev-auth.service.ts`.
 * - Production: strictly fail-closed (`null`) until Spring Boot `/auth/me` is connected.
 */
export async function getCurrentUser(): Promise<AuthUser | null> {
  if (process.env.NODE_ENV !== "development") {
    return null;
  }
  const { getDevSessionUser } = await import("@/services/dev/dev-auth.service");
  return getDevSessionUser();
}
