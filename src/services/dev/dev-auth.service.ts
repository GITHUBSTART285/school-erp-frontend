import { cookies } from "next/headers";

import {
  DEV_SESSION_TTL_MS,
  createDevSession,
  deleteDevSession,
  getDevUserBySessionToken,
  isDevAuthEnabled,
} from "@/services/dev/dev-auth.store";
import type { AuthUser } from "@/types/rbac/rbac.types";

const DEV_SESSION_COOKIE = "school_erp_dev_session";

/**
 * Reads the active development-only HttpOnly session cookie.
 * Always returns `null` outside `NODE_ENV === "development"`.
 */
export async function getDevSessionUser(): Promise<AuthUser | null> {
  if (!isDevAuthEnabled()) return null;
  const cookieStore = await cookies();
  const token = cookieStore.get(DEV_SESSION_COOKIE)?.value;
  return getDevUserBySessionToken(token);
}

/**
 * Server-only helper returning the current dev session cookie value so session
 * management can flag `isCurrent` and prevent accidental self-revocation.
 * Never pass this value to Client Components.
 */
export async function getDevSessionToken(): Promise<string | undefined> {
  if (!isDevAuthEnabled()) return undefined;
  const cookieStore = await cookies();
  return cookieStore.get(DEV_SESSION_COOKIE)?.value;
}

export async function startDevSession(userId: string): Promise<void> {
  if (!isDevAuthEnabled()) return;
  const token = createDevSession(userId);
  if (!token) return;
  const cookieStore = await cookies();
  cookieStore.set(DEV_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: false,
    maxAge: Math.floor(DEV_SESSION_TTL_MS / 1000),
  });
}

export async function endDevSession(): Promise<void> {
  if (!isDevAuthEnabled()) return;
  const cookieStore = await cookies();
  const token = cookieStore.get(DEV_SESSION_COOKIE)?.value;
  deleteDevSession(token);
  cookieStore.delete(DEV_SESSION_COOKIE);
}
