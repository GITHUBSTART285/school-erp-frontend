"use server";

import { revalidatePath } from "next/cache";

import { getCurrentUser } from "@/lib/auth-session";
import { hasRole } from "@/lib/rbac";
import { zodIssuesToFieldErrors } from "@/lib/validation";
import { updateOrganizationProfileSchema } from "@/schemas/organization/organization.schema";
import { updateMyOrganization } from "@/services/organization/organization.service";
import type { ActionResult } from "@/types/action-result";
import type {
  Organization,
  OrganizationErrorCode,
} from "@/types/organization/organization.types";
import type { AuthUser } from "@/types/rbac/rbac.types";

export type OrganizationProfileActionResult<T = Organization> = ActionResult<
  T,
  OrganizationErrorCode
>;

async function requireOrgOwner(): Promise<
  | { ok: true; user: AuthUser }
  | { ok: false; code: OrganizationErrorCode; message: string }
> {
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
      message:
        "Only Super / Group Admin accounts can manage the organization profile.",
    };
  }
  if (!user.organizationId?.trim()) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Organization identity is missing. Access denied.",
    };
  }
  return { ok: true, user };
}

export async function updateOrganizationProfileAction(
  rawInput: unknown,
): Promise<OrganizationProfileActionResult> {
  const auth = await requireOrgOwner();
  if (!auth.ok) return auth;

  const parsed = updateOrganizationProfileSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted organization fields.",
      fieldErrors: zodIssuesToFieldErrors(parsed.error.issues),
    };
  }

  const result = await updateMyOrganization(auth.user, parsed.data);
  if (!result.ok) {
    return result;
  }

  revalidatePath("/settings/organization");
  return {
    ok: true,
    data: result.data,
    message: `Organization profile for "${result.data.name}" updated.`,
  };
}
