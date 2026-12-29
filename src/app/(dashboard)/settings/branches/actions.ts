"use server";

import { revalidatePath } from "next/cache";

import { getCurrentUser } from "@/lib/auth-session";
import { hasRole } from "@/lib/rbac";
import {
  branchStatusSchema,
  createBranchSchema,
  updateBranchSchema,
} from "@/schemas/organization/branch.schema";
import {
  createOrganizationBranch,
  getOrganizationBranchById,
  setOrganizationBranchActive,
  updateOrganizationBranch,
} from "@/services/organization/organization.service";
import type { ActionResult } from "@/types/action-result";
import type {
  Branch,
  OrganizationErrorCode,
} from "@/types/organization/organization.types";
import type { AuthUser } from "@/types/rbac/rbac.types";

export type BranchActionResult<T = Branch> =
  | { ok: true; data: T; message?: string }
  | {
      ok: false;
      code?: OrganizationErrorCode;
      message: string;
      fieldErrors?: Record<string, string>;
    };

function toFieldErrors(
  issues: readonly { path: readonly PropertyKey[]; message: string }[],
): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".");
    if (key && !(key in fieldErrors)) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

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
      message: "Only Super / Group Admin accounts can manage branches.",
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

/**
 * Authoritative branch deactivation dependency-check boundary.
 *
 * Current frontend has no database-backed dependency checks for active users,
 * students, or pending inter-branch transfers. It fails safely instead of
 * silently deactivating a branch or inventing fake dependency counts.
 *
 * Replace this body once Spring Boot provides an authoritative transactional
 * dependency check and deactivation endpoint.
 */
async function checkBranchDeactivationDependencies(
  actor: AuthUser,
  branchId: string,
): Promise<{ ok: true } | { ok: false; code: OrganizationErrorCode; message: string }> {
  // Verify ownership/existence first so cross-org IDs return NOT_FOUND without leaking details.
  const existing = await getOrganizationBranchById(actor, branchId);
  if (!existing.ok) {
    return { ok: false, code: existing.code, message: existing.message };
  }

  return {
    ok: false,
    code: "UNAVAILABLE",
    message:
      "Branch deactivation is paused until authoritative backend dependency checks (active users, students, and pending transfers) are connected. No status change was made.",
  };
}

export async function createBranchAction(
  rawInput: unknown,
): Promise<BranchActionResult> {
  const auth = await requireOrgOwner();
  if (!auth.ok) return auth;

  const parsed = createBranchSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted branch fields.",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }

  const result = await createOrganizationBranch(auth.user, parsed.data);
  if (!result.ok) {
    return result;
  }

  revalidatePath("/settings/branches");
  return {
    ok: true,
    data: result.data,
    message: `Branch "${result.data.name}" (${result.data.code}) created.`,
  };
}

export async function updateBranchAction(
  branchId: string,
  rawInput: unknown,
): Promise<BranchActionResult> {
  const auth = await requireOrgOwner();
  if (!auth.ok) return auth;

  const parsed = updateBranchSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted branch fields.",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }

  const result = await updateOrganizationBranch(auth.user, branchId, parsed.data);
  if (!result.ok) {
    return result;
  }

  revalidatePath("/settings/branches");
  return {
    ok: true,
    data: result.data,
    message: `Branch "${result.data.name}" updated.`,
  };
}

export async function setBranchActiveAction(
  branchId: string,
  rawInput: unknown,
): Promise<BranchActionResult> {
  const auth = await requireOrgOwner();
  if (!auth.ok) return auth;

  const parsed = branchStatusSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Provide a valid branch status.",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }

  if (!parsed.data.isActive) {
    const depCheck = await checkBranchDeactivationDependencies(
      auth.user,
      branchId,
    );
    if (!depCheck.ok) return depCheck;
  }

  const result = await setOrganizationBranchActive(
    auth.user,
    branchId,
    parsed.data,
  );
  if (!result.ok) {
    return result;
  }

  revalidatePath("/settings/branches");
  return {
    ok: true,
    data: result.data,
    message: `Branch "${result.data.name}" ${parsed.data.isActive ? "activated" : "deactivated"}.`,
  };
}

// Re-export type compatibility check for consumers referencing ActionResult.
export type { ActionResult };
