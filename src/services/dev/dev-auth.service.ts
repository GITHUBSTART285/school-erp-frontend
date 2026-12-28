import { cookies } from "next/headers";

import {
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
  });
}

export async function endDevSession(): Promise<void> {
  if (!isDevAuthEnabled()) return;
  const cookieStore = await cookies();
  const token = cookieStore.get(DEV_SESSION_COOKIE)?.value;
  deleteDevSession(token);
  cookieStore.delete(DEV_SESSION_COOKIE);
}
