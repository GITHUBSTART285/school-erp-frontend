import {
  isDevAuthEnabled,
  listDevUsers,
  type DevUserPublic,
} from "@/services/dev/dev-auth.store";

export type ManagedUser = DevUserPublic;

/**
 * API-ready user management service boundary.
 * Returns development-only sanitized user records when `NODE_ENV === "development"`;
 * returns `[]` in production until Spring Boot APIs are connected.
 * Passwords and hashes are never returned.
 */
export async function listManagedUsers(): Promise<ManagedUser[]> {
  if (!isDevAuthEnabled()) return [];
  return listDevUsers();
}
