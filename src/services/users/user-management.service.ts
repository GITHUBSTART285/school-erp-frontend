import type { UpdateUserInput } from "@/schemas/users/manage-user.schema";
import {
  isDevAuthEnabled,
  listDevUsers,
  resetDevUserPassword,
  setDevUserActive,
  updateDevUser,
  type DevUserPublic,
} from "@/services/dev/dev-auth.store";
import type { ActionResult } from "@/types/action-result";

export type ManagedUser = DevUserPublic;

/**
 * API-ready user management service boundary.
 * Returns development-only sanitized user records when `NODE_ENV === "development"`;
 * fails closed in production until Spring Boot APIs are connected.
 * Passwords and hashes are never returned.
 */
export async function listManagedUsers(): Promise<ManagedUser[]> {
  if (!isDevAuthEnabled()) return [];
  return listDevUsers();
}

export async function updateManagedUser(
  id: string,
  input: UpdateUserInput,
): Promise<ActionResult> {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      message: "User management service is not connected yet.",
    };
  }
  const result = updateDevUser(id, input);
  if (!result.ok) {
    return {
      ok: false,
      message: result.message,
      fieldErrors: result.fieldErrors,
    };
  }
  return { ok: true };
}

export async function resetManagedUserPassword(
  id: string,
  newPassword: string,
): Promise<ActionResult> {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      message: "User management service is not connected yet.",
    };
  }
  const result = resetDevUserPassword(id, newPassword);
  if (!result.ok) {
    return { ok: false, message: result.message };
  }
  return { ok: true };
}

export async function setManagedUserActive(
  id: string,
  isActive: boolean,
): Promise<ActionResult> {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      message: "User management service is not connected yet.",
    };
  }
  const result = setDevUserActive(id, isActive);
  if (!result.ok) {
    return { ok: false, message: result.message };
  }
  return { ok: true };
}
