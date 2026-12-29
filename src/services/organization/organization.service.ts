import { hasRole } from "@/lib/rbac";
import {
  branchStatusSchema,
  createBranchSchema,
  updateBranchSchema,
} from "@/schemas/organization/branch.schema";
import {
  createCitySchema,
  createRegionSchema,
  updateCitySchema,
  updateOrganizationProfileSchema,
  updateRegionSchema,
} from "@/schemas/organization/organization.schema";
import { isDevAuthEnabled } from "@/services/dev/dev-auth.store";
import {
  createDevBranch,
  createDevCity,
  createDevRegion,
  getDevBranchById,
  getDevOrganization,
  listDevBranches,
  listDevCities,
  listDevRegions,
  setDevBranchActive,
  updateDevBranch,
  updateDevCity,
  updateDevOrganization,
  updateDevRegion,
} from "@/services/dev/dev-organization.store";
import type {
  Branch,
  City,
  Organization,
  OrganizationServiceResult,
  Region,
} from "@/types/organization/organization.types";
import type { AuthUser } from "@/types/rbac/rbac.types";

/**
 * API-ready Organization & Branch service boundary.
 *
 * Current mode:
 * - Development (`NODE_ENV === "development"`): uses isolated `dev-organization.store.ts`.
 * - Production: strictly fail-closed (`UNAVAILABLE`); never falls back to dev store.
 *
 * Security rules:
 * - Ownership is derived EXCLUSIVELY from `actor.organizationId` (never from client input).
 * - Only `SUPER_GROUP_ADMIN` with a valid non-empty `organizationId` may access or mutate.
 * - Missing `actor`, non-Super-Admin role, or missing `organizationId` fails closed.
 */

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

function authorizeOrgOwner(
  actor: AuthUser | null,
):
  | { ok: true; organizationId: string }
  | {
      ok: false;
      code: "UNAUTHENTICATED" | "FORBIDDEN" | "UNAVAILABLE";
      message: string;
    } {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message: "Organization service is not connected yet.",
    };
  }

  if (!actor) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      message: "Authentication required.",
    };
  }

  if (!hasRole(actor, "SUPER_GROUP_ADMIN")) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Only Super / Group Admin accounts can manage organization branches.",
    };
  }

  const organizationId =
    typeof actor.organizationId === "string"
      ? actor.organizationId.trim()
      : "";
  if (!organizationId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Organization identity is missing. Access denied.",
    };
  }

  return { ok: true, organizationId };
}

export async function getMyOrganization(
  actor: AuthUser | null,
): Promise<OrganizationServiceResult<Organization>> {
  const auth = authorizeOrgOwner(actor);
  if (!auth.ok) return auth;

  const org = getDevOrganization(auth.organizationId);
  if (!org) {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "Organization not found.",
    };
  }

  return { ok: true, data: org };
}

export async function updateMyOrganization(
  actor: AuthUser | null,
  rawInput: unknown,
): Promise<OrganizationServiceResult<Organization>> {
  const auth = authorizeOrgOwner(actor);
  if (!auth.ok) return auth;

  const parsed = updateOrganizationProfileSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted organization fields.",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }

  return updateDevOrganization(auth.organizationId, parsed.data);
}

export async function listOrganizationRegions(
  actor: AuthUser | null,
): Promise<OrganizationServiceResult<Region[]>> {
  const auth = authorizeOrgOwner(actor);
  if (!auth.ok) return auth;
  return { ok: true, data: listDevRegions(auth.organizationId) };
}

export async function listOrganizationCities(
  actor: AuthUser | null,
  regionId?: string,
): Promise<OrganizationServiceResult<City[]>> {
  const auth = authorizeOrgOwner(actor);
  if (!auth.ok) return auth;
  return { ok: true, data: listDevCities(auth.organizationId, regionId) };
}

export async function listOrganizationBranches(
  actor: AuthUser | null,
): Promise<OrganizationServiceResult<Branch[]>> {
  const auth = authorizeOrgOwner(actor);
  if (!auth.ok) return auth;
  return { ok: true, data: listDevBranches(auth.organizationId) };
}

export async function getOrganizationBranchById(
  actor: AuthUser | null,
  branchId: string,
): Promise<OrganizationServiceResult<Branch>> {
  const auth = authorizeOrgOwner(actor);
  if (!auth.ok) return auth;

  const branch = getDevBranchById(auth.organizationId, branchId);
  if (!branch) {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "Branch not found.",
    };
  }

  return { ok: true, data: branch };
}

export async function createOrganizationBranch(
  actor: AuthUser | null,
  rawInput: unknown,
): Promise<OrganizationServiceResult<Branch>> {
  const auth = authorizeOrgOwner(actor);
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

  return createDevBranch(auth.organizationId, parsed.data);
}

export async function updateOrganizationBranch(
  actor: AuthUser | null,
  branchId: string,
  rawInput: unknown,
): Promise<OrganizationServiceResult<Branch>> {
  const auth = authorizeOrgOwner(actor);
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

  return updateDevBranch(auth.organizationId, branchId, parsed.data);
}

export async function setOrganizationBranchActive(
  actor: AuthUser | null,
  branchId: string,
  rawInput: unknown,
): Promise<OrganizationServiceResult<Branch>> {
  const auth = authorizeOrgOwner(actor);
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

  return setDevBranchActive(
    auth.organizationId,
    branchId,
    parsed.data.isActive,
  );
}

export async function createOrganizationRegion(
  actor: AuthUser | null,
  rawInput: unknown,
): Promise<OrganizationServiceResult<Region>> {
  const auth = authorizeOrgOwner(actor);
  if (!auth.ok) return auth;

  const parsed = createRegionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted region fields.",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }

  return createDevRegion(auth.organizationId, parsed.data);
}

export async function updateOrganizationRegion(
  actor: AuthUser | null,
  regionId: string,
  rawInput: unknown,
): Promise<OrganizationServiceResult<Region>> {
  const auth = authorizeOrgOwner(actor);
  if (!auth.ok) return auth;

  const parsed = updateRegionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted region fields.",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }

  return updateDevRegion(auth.organizationId, regionId, parsed.data);
}

export async function createOrganizationCity(
  actor: AuthUser | null,
  rawInput: unknown,
): Promise<OrganizationServiceResult<City>> {
  const auth = authorizeOrgOwner(actor);
  if (!auth.ok) return auth;

  const parsed = createCitySchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted city fields.",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }

  return createDevCity(auth.organizationId, parsed.data);
}

export async function updateOrganizationCity(
  actor: AuthUser | null,
  cityId: string,
  rawInput: unknown,
): Promise<OrganizationServiceResult<City>> {
  const auth = authorizeOrgOwner(actor);
  if (!auth.ok) return auth;

  const parsed = updateCitySchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted city fields.",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }

  return updateDevCity(auth.organizationId, cityId, parsed.data);
}
