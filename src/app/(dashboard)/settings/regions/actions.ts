"use server";

import { revalidatePath } from "next/cache";

import { getCurrentUser } from "@/lib/auth-session";
import { hasRole } from "@/lib/rbac";
import { zodIssuesToFieldErrors } from "@/lib/validation";
import {
  createCitySchema,
  createRegionSchema,
  updateCitySchema,
  updateRegionSchema,
} from "@/schemas/organization/organization.schema";
import {
  createOrganizationCity,
  createOrganizationRegion,
  updateOrganizationCity,
  updateOrganizationRegion,
} from "@/services/organization/organization.service";
import type { ActionResult } from "@/types/action-result";
import type {
  City,
  OrganizationErrorCode,
  Region,
} from "@/types/organization/organization.types";
import type { AuthUser } from "@/types/rbac/rbac.types";

export type GeoActionResult<T = Region | City> = ActionResult<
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
        "Only Super / Group Admin accounts can manage regions and cities.",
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

function revalidateGeoRoutes() {
  revalidatePath("/settings/regions");
  revalidatePath("/settings/branches");
}

export async function createRegionAction(
  rawInput: unknown,
): Promise<GeoActionResult<Region>> {
  const auth = await requireOrgOwner();
  if (!auth.ok) return auth;

  const parsed = createRegionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted region fields.",
      fieldErrors: zodIssuesToFieldErrors(parsed.error.issues),
    };
  }

  const res = await createOrganizationRegion(auth.user, parsed.data);
  if (!res.ok) return res;

  revalidateGeoRoutes();
  return {
    ok: true,
    data: res.data,
    message: `Region "${res.data.name}" (${res.data.code}) created.`,
  };
}

export async function updateRegionAction(
  regionId: string,
  rawInput: unknown,
): Promise<GeoActionResult<Region>> {
  const auth = await requireOrgOwner();
  if (!auth.ok) return auth;

  const parsed = updateRegionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted region fields.",
      fieldErrors: zodIssuesToFieldErrors(parsed.error.issues),
    };
  }

  const res = await updateOrganizationRegion(auth.user, regionId, parsed.data);
  if (!res.ok) return res;

  revalidateGeoRoutes();
  return {
    ok: true,
    data: res.data,
    message: `Region "${res.data.name}" updated.`,
  };
}

export async function createCityAction(
  rawInput: unknown,
): Promise<GeoActionResult<City>> {
  const auth = await requireOrgOwner();
  if (!auth.ok) return auth;

  const parsed = createCitySchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted city fields.",
      fieldErrors: zodIssuesToFieldErrors(parsed.error.issues),
    };
  }

  const res = await createOrganizationCity(auth.user, parsed.data);
  if (!res.ok) return res;

  revalidateGeoRoutes();
  return {
    ok: true,
    data: res.data,
    message: `City "${res.data.name}" created.`,
  };
}

export async function updateCityAction(
  cityId: string,
  rawInput: unknown,
): Promise<GeoActionResult<City>> {
  const auth = await requireOrgOwner();
  if (!auth.ok) return auth;

  const parsed = updateCitySchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Please fix the highlighted city fields.",
      fieldErrors: zodIssuesToFieldErrors(parsed.error.issues),
    };
  }

  const res = await updateOrganizationCity(auth.user, cityId, parsed.data);
  if (!res.ok) return res;

  revalidateGeoRoutes();
  return {
    ok: true,
    data: res.data,
    message: `City "${res.data.name}" updated.`,
  };
}
