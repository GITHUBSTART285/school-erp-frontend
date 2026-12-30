"use server";

import { revalidatePath } from "next/cache";

import { getCurrentUser } from "@/lib/auth-session";
import { hasRole } from "@/lib/rbac";
import {
  activateAcademicYear,
  createAcademicYear,
  lockAcademicYear,
  removeBranchPolicyOverride,
  updateCentralPolicy,
  updateCentralSettings,
  upsertBranchPolicyOverride,
} from "@/services/settings/school-config.service";
import type { OrganizationErrorCode } from "@/types/organization/organization.types";
import type { AuthUser } from "@/types/rbac/rbac.types";

export type SchoolConfigActionResult<T = unknown> =
  | { ok: true; data: T; message: string }
  | {
      ok: false;
      code?: OrganizationErrorCode;
      message: string;
      fieldErrors?: Record<string, string>;
    };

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
        "Only Super / Group Admin accounts can manage school configuration.",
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

export async function updateCentralSettingsAction(
  rawInput: unknown,
): Promise<SchoolConfigActionResult> {
  const auth = await requireOrgOwner();
  if (!auth.ok) return auth;
  const res = await updateCentralSettings(auth.user, rawInput);
  if (!res.ok) return res;
  revalidatePath("/settings/school-config");
  return { ok: true, data: res.data, message: "Central school settings saved." };
}

export async function createAcademicYearAction(
  rawInput: unknown,
): Promise<SchoolConfigActionResult> {
  const auth = await requireOrgOwner();
  if (!auth.ok) return auth;
  const res = await createAcademicYear(auth.user, rawInput);
  if (!res.ok) return res;
  revalidatePath("/settings/school-config");
  return {
    ok: true,
    data: res.data,
    message: `Academic year ${res.data.label} created.`,
  };
}

export async function activateAcademicYearAction(
  academicYearId: string,
): Promise<SchoolConfigActionResult> {
  const auth = await requireOrgOwner();
  if (!auth.ok) return auth;
  const res = await activateAcademicYear(auth.user, academicYearId);
  if (!res.ok) return res;
  revalidatePath("/settings/school-config");
  return {
    ok: true,
    data: res.data,
    message: `Academic year ${res.data.label} is now active.`,
  };
}

export async function lockAcademicYearAction(
  academicYearId: string,
): Promise<SchoolConfigActionResult> {
  const auth = await requireOrgOwner();
  if (!auth.ok) return auth;
  const res = await lockAcademicYear(auth.user, academicYearId);
  if (!res.ok) return res;
  revalidatePath("/settings/school-config");
  return {
    ok: true,
    data: res.data,
    message: `Academic year ${res.data.label} locked.`,
  };
}

export async function updateCentralPolicyAction(
  rawInput: unknown,
): Promise<SchoolConfigActionResult> {
  const auth = await requireOrgOwner();
  if (!auth.ok) return auth;
  const res = await updateCentralPolicy(auth.user, rawInput);
  if (!res.ok) return res;
  revalidatePath("/settings/school-config");
  return {
    ok: true,
    data: res.data,
    message: `Policy "${res.data.title}" updated.`,
  };
}

export async function upsertBranchPolicyOverrideAction(
  rawInput: unknown,
): Promise<SchoolConfigActionResult> {
  const auth = await requireOrgOwner();
  if (!auth.ok) return auth;
  const res = await upsertBranchPolicyOverride(auth.user, rawInput);
  if (!res.ok) return res;
  revalidatePath("/settings/school-config");
  return { ok: true, data: res.data, message: "Branch policy override saved." };
}

export async function removeBranchPolicyOverrideAction(
  overrideId: string,
): Promise<SchoolConfigActionResult> {
  const auth = await requireOrgOwner();
  if (!auth.ok) return auth;
  const res = await removeBranchPolicyOverride(auth.user, overrideId);
  if (!res.ok) return res;
  revalidatePath("/settings/school-config");
  return { ok: true, data: res.data, message: "Branch policy override removed." };
}
