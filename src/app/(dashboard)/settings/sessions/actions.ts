"use server";

import { revalidatePath } from "next/cache";

import { getCurrentUser } from "@/lib/auth-session";
import { hasRole } from "@/lib/rbac";
import { getDevSessionToken } from "@/services/dev/dev-auth.service";
import { revokeOrganizationSession } from "@/services/users/session-management.service";
import type { ActionResult } from "@/types/action-result";
import type { OrganizationErrorCode } from "@/types/organization/organization.types";

export type SessionActionResult =
  | { ok: true; message: string }
  | Omit<
      Extract<ActionResult<undefined, OrganizationErrorCode>, { ok: false }>,
      "fieldErrors"
    >;

export async function revokeSessionAction(
  sessionId: string,
): Promise<SessionActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      message: "Authentication required.",
    };
  }
  if (!hasRole(user, "SUPER_GROUP_ADMIN")) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Only Super / Group Admin accounts can revoke user sessions.",
    };
  }
  if (!user.organizationId?.trim()) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Organization identity is missing. Access denied.",
    };
  }

  const currentToken = await getDevSessionToken();
  const result = await revokeOrganizationSession(user, sessionId, currentToken);
  if (!result.ok) {
    return result;
  }

  revalidatePath("/settings/sessions");
  return { ok: true, message: "Session revoked successfully." };
}
