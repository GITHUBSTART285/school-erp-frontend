import type { InitialSetupInput } from "@/schemas/auth/initial-setup.schema";
import type { ActionResult } from "@/types/action-result";

export type InitialSetupPayload = Omit<InitialSetupInput, "confirmPassword">;

/**
 * API-ready boundary for the future Spring Boot one-time Super Admin bootstrap endpoint.
 *
 * Security rules to be enforced by the backend when integrated:
 * - One-time bootstrap authorization (reject once a Super Admin exists)
 * - Duplicate Super Admin / email / Login ID prevention
 * - Secure password hashing and credential provisioning
 *
 * Never creates mock users or simulates successful account creation.
 */
export async function submitInitialSuperAdminSetup(
  payload: InitialSetupPayload,
): Promise<ActionResult> {
  void payload;
  return {
    ok: false,
    message:
      "Initial setup service is not connected yet. No Super Admin account was created.",
  };
}
