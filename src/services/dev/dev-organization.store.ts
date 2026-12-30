import { randomUUID } from "node:crypto";

import { normalizeBranchCode } from "@/schemas/organization/branch.schema";
import { normalizeRegionCode } from "@/schemas/organization/organization.schema";
import {
  DEV_ORGANIZATION_ID,
  isDevAuthEnabled,
} from "@/services/dev/dev-auth.store";
import type {
  Branch,
  BranchAddress,
  BranchContact,
  City,
  Organization,
  OrganizationAddress,
  OrganizationContact,
  OrganizationServiceResult,
  Region,
} from "@/types/organization/organization.types";

/**
 * Isolated development-only in-memory Organization & Branch store.
 *
 * - Strictly gated by `isDevAuthEnabled()` (`NODE_ENV === "development"`).
 * - Never used in production builds.
 * - Does NOT alter `DEMO_BRANCHES` or `authorizedBranchIds` behavior.
 * - Every read and write requires a matching `organizationId`.
 */

const SEED_TIMESTAMP = "2026-04-01T00:00:00.000Z";

type DevOrgStoreState = {
  organizations: Organization[];
  regions: Region[];
  cities: City[];
  branches: Branch[];
};

const g = globalThis as unknown as {
  __devOrgState?: DevOrgStoreState;
};

function createInitialState(): DevOrgStoreState {
  return {
    organizations: [
      {
        id: DEV_ORGANIZATION_ID,
        name: "Shri M. Raizada Global School",
        code: "SMRGS",
        isActive: true,
        createdAt: SEED_TIMESTAMP,
        updatedAt: SEED_TIMESTAMP,
      },
    ],
    regions: [
      {
        id: "reg-dev-north",
        organizationId: DEV_ORGANIZATION_ID,
        name: "North Region",
        code: "NORTH",
      },
      {
        id: "reg-dev-central",
        organizationId: DEV_ORGANIZATION_ID,
        name: "Central Region",
        code: "CENTRAL",
      },
    ],
    cities: [
      {
        id: "city-dev-lucknow",
        organizationId: DEV_ORGANIZATION_ID,
        regionId: "reg-dev-north",
        name: "Lucknow",
      },
      {
        id: "city-dev-kanpur",
        organizationId: DEV_ORGANIZATION_ID,
        regionId: "reg-dev-central",
        name: "Kanpur",
      },
    ],
    branches: [
      {
        id: "br-dev-001",
        organizationId: DEV_ORGANIZATION_ID,
        name: "Main Campus",
        code: "MAIN-01",
        cityId: "city-dev-lucknow",
        regionId: "reg-dev-north",
        isActive: true,
        createdAt: SEED_TIMESTAMP,
        updatedAt: SEED_TIMESTAMP,
      },
      {
        id: "br-dev-002",
        organizationId: DEV_ORGANIZATION_ID,
        name: "City Campus",
        code: "CITY-01",
        cityId: "city-dev-kanpur",
        regionId: "reg-dev-central",
        isActive: true,
        createdAt: SEED_TIMESTAMP,
        updatedAt: SEED_TIMESTAMP,
      },
    ],
  };
}

function getState(): DevOrgStoreState | null {
  if (!isDevAuthEnabled()) return null;
  if (!g.__devOrgState) {
    g.__devOrgState = createInitialState();
  }
  return g.__devOrgState;
}

function normalizeOrgId(organizationId: string | null | undefined): string | null {
  if (typeof organizationId !== "string") return null;
  const trimmed = organizationId.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function cloneOrg(org: Organization): Organization {
  return {
    ...org,
    address: org.address ? { ...org.address } : undefined,
    contact: org.contact ? { ...org.contact } : undefined,
  };
}

function cloneRegion(region: Region): Region {
  return { ...region };
}

function cloneCity(city: City): City {
  return { ...city };
}

function cloneBranch(branch: Branch): Branch {
  return {
    ...branch,
    address: branch.address ? { ...branch.address } : undefined,
    contact: branch.contact ? { ...branch.contact } : undefined,
  };
}

function validateRegionAndCity(
  state: DevOrgStoreState,
  organizationId: string,
  regionId: string,
  cityId: string,
): { ok: true } | { ok: false; message: string; fieldErrors: Record<string, string> } {
  const region = state.regions.find(
    (item) => item.id === regionId && item.organizationId === organizationId,
  );
  if (!region) {
    return {
      ok: false,
      message: "Selected region does not belong to your organization.",
      fieldErrors: { regionId: "Select a valid region for your organization." },
    };
  }

  const city = state.cities.find(
    (item) => item.id === cityId && item.organizationId === organizationId,
  );
  if (!city) {
    return {
      ok: false,
      message: "Selected city does not belong to your organization.",
      fieldErrors: { cityId: "Select a valid city for your organization." },
    };
  }

  if (city.regionId !== region.id) {
    return {
      ok: false,
      message: "Selected city does not belong to the chosen region.",
      fieldErrors: { cityId: "Select a city within the chosen region." },
    };
  }

  return { ok: true };
}

export function getDevOrganization(
  organizationId: string | null | undefined,
): Organization | null {
  const state = getState();
  const orgId = normalizeOrgId(organizationId);
  if (!state || !orgId) return null;
  const org = state.organizations.find((item) => item.id === orgId);
  return org ? cloneOrg(org) : null;
}

export type DevOrganizationProfileWriteInput = {
  name: string;
  address?: OrganizationAddress;
  contact?: OrganizationContact;
};

export function updateDevOrganization(
  organizationId: string | null | undefined,
  input: DevOrganizationProfileWriteInput,
): OrganizationServiceResult<Organization> {
  const state = getState();
  if (!state) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message: "Organization service is not connected yet.",
    };
  }

  const orgId = normalizeOrgId(organizationId);
  if (!orgId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Organization identity is required.",
    };
  }

  const index = state.organizations.findIndex((item) => item.id === orgId);
  if (index === -1) {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "Organization not found.",
    };
  }

  const current = state.organizations[index];
  const updated: Organization = {
    id: current.id,
    code: current.code,
    isActive: current.isActive,
    createdAt: current.createdAt,
    name: input.name.trim(),
    address: input.address ? { ...input.address } : undefined,
    contact: input.contact ? { ...input.contact } : undefined,
    updatedAt: new Date().toISOString(),
  };

  state.organizations[index] = updated;
  return { ok: true, data: cloneOrg(updated) };
}

export function listDevRegions(
  organizationId: string | null | undefined,
): Region[] {
  const state = getState();
  const orgId = normalizeOrgId(organizationId);
  if (!state || !orgId) return [];
  return state.regions
    .filter((item) => item.organizationId === orgId)
    .map(cloneRegion);
}

export function listDevCities(
  organizationId: string | null | undefined,
  regionId?: string,
): City[] {
  const state = getState();
  const orgId = normalizeOrgId(organizationId);
  if (!state || !orgId) return [];
  return state.cities
    .filter(
      (item) =>
        item.organizationId === orgId &&
        (!regionId || item.regionId === regionId),
    )
    .map(cloneCity);
}

export function listDevBranches(
  organizationId: string | null | undefined,
): Branch[] {
  const state = getState();
  const orgId = normalizeOrgId(organizationId);
  if (!state || !orgId) return [];
  return state.branches
    .filter((item) => item.organizationId === orgId)
    .map(cloneBranch);
}

export function getDevBranchById(
  organizationId: string | null | undefined,
  branchId: string,
): Branch | null {
  const state = getState();
  const orgId = normalizeOrgId(organizationId);
  if (!state || !orgId || !branchId.trim()) return null;
  const found = state.branches.find(
    (item) => item.id === branchId && item.organizationId === orgId,
  );
  return found ? cloneBranch(found) : null;
}

export type DevBranchWriteInput = {
  name: string;
  code: string;
  regionId: string;
  cityId: string;
  address?: BranchAddress;
  contact?: BranchContact;
};

export function createDevBranch(
  organizationId: string | null | undefined,
  input: DevBranchWriteInput,
): OrganizationServiceResult<Branch> {
  const state = getState();
  if (!state) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message: "Organization service is not connected yet.",
    };
  }

  const orgId = normalizeOrgId(organizationId);
  if (!orgId || !state.organizations.some((item) => item.id === orgId)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to manage branches for this organization.",
    };
  }

  const geoCheck = validateRegionAndCity(
    state,
    orgId,
    input.regionId,
    input.cityId,
  );
  if (!geoCheck.ok) {
    return {
      ok: false,
      code: "VALIDATION",
      message: geoCheck.message,
      fieldErrors: geoCheck.fieldErrors,
    };
  }

  const normalizedCode = normalizeBranchCode(input.code);
  const duplicateCode = state.branches.some(
    (item) => item.organizationId === orgId && item.code === normalizedCode,
  );
  if (duplicateCode) {
    return {
      ok: false,
      code: "CONFLICT",
      message: "A branch with this code already exists in your organization.",
      fieldErrors: { code: "This branch code is already in use." },
    };
  }

  const now = new Date().toISOString();
  const branch: Branch = {
    id: `br-${randomUUID()}`,
    organizationId: orgId,
    name: input.name.trim(),
    code: normalizedCode,
    regionId: input.regionId,
    cityId: input.cityId,
    address: input.address ? { ...input.address } : undefined,
    contact: input.contact ? { ...input.contact } : undefined,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };

  state.branches.push(branch);
  return { ok: true, data: cloneBranch(branch) };
}

export function updateDevBranch(
  organizationId: string | null | undefined,
  branchId: string,
  input: DevBranchWriteInput,
): OrganizationServiceResult<Branch> {
  const state = getState();
  if (!state) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message: "Organization service is not connected yet.",
    };
  }

  const orgId = normalizeOrgId(organizationId);
  if (!orgId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Organization identity is required.",
    };
  }

  const index = state.branches.findIndex(
    (item) => item.id === branchId && item.organizationId === orgId,
  );
  if (index === -1) {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "Branch not found.",
    };
  }

  const geoCheck = validateRegionAndCity(
    state,
    orgId,
    input.regionId,
    input.cityId,
  );
  if (!geoCheck.ok) {
    return {
      ok: false,
      code: "VALIDATION",
      message: geoCheck.message,
      fieldErrors: geoCheck.fieldErrors,
    };
  }

  const normalizedCode = normalizeBranchCode(input.code);
  const duplicateCode = state.branches.some(
    (item) =>
      item.id !== branchId &&
      item.organizationId === orgId &&
      item.code === normalizedCode,
  );
  if (duplicateCode) {
    return {
      ok: false,
      code: "CONFLICT",
      message: "A branch with this code already exists in your organization.",
      fieldErrors: { code: "This branch code is already in use." },
    };
  }

  const current = state.branches[index];
  const updated: Branch = {
    id: current.id,
    organizationId: current.organizationId,
    createdAt: current.createdAt,
    isActive: current.isActive,
    name: input.name.trim(),
    code: normalizedCode,
    regionId: input.regionId,
    cityId: input.cityId,
    address: input.address ? { ...input.address } : undefined,
    contact: input.contact ? { ...input.contact } : undefined,
    updatedAt: new Date().toISOString(),
  };

  state.branches[index] = updated;
  return { ok: true, data: cloneBranch(updated) };
}

export function setDevBranchActive(
  organizationId: string | null | undefined,
  branchId: string,
  isActive: boolean,
): OrganizationServiceResult<Branch> {
  const state = getState();
  if (!state) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message: "Organization service is not connected yet.",
    };
  }

  const orgId = normalizeOrgId(organizationId);
  if (!orgId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Organization identity is required.",
    };
  }

  const index = state.branches.findIndex(
    (item) => item.id === branchId && item.organizationId === orgId,
  );
  if (index === -1) {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "Branch not found.",
    };
  }

  const current = state.branches[index];
  const updated: Branch = {
    ...current,
    isActive,
    updatedAt: new Date().toISOString(),
  };

  state.branches[index] = updated;
  return { ok: true, data: cloneBranch(updated) };
}

export type DevRegionWriteInput = {
  name: string;
  code: string;
};

export function createDevRegion(
  organizationId: string | null | undefined,
  input: DevRegionWriteInput,
): OrganizationServiceResult<Region> {
  const state = getState();
  if (!state) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message: "Organization service is not connected yet.",
    };
  }

  const orgId = normalizeOrgId(organizationId);
  if (!orgId || !state.organizations.some((item) => item.id === orgId)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to manage regions for this organization.",
    };
  }

  const normalizedCode = normalizeRegionCode(input.code);
  const duplicateCode = state.regions.some(
    (item) => item.organizationId === orgId && item.code === normalizedCode,
  );
  if (duplicateCode) {
    return {
      ok: false,
      code: "CONFLICT",
      message: "A region with this code already exists in your organization.",
      fieldErrors: { code: "This region code is already in use." },
    };
  }

  const region: Region = {
    id: `reg-${randomUUID()}`,
    organizationId: orgId,
    name: input.name.trim(),
    code: normalizedCode,
  };

  state.regions.push(region);
  return { ok: true, data: cloneRegion(region) };
}

export function updateDevRegion(
  organizationId: string | null | undefined,
  regionId: string,
  input: DevRegionWriteInput,
): OrganizationServiceResult<Region> {
  const state = getState();
  if (!state) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message: "Organization service is not connected yet.",
    };
  }

  const orgId = normalizeOrgId(organizationId);
  if (!orgId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Organization identity is required.",
    };
  }

  const index = state.regions.findIndex(
    (item) => item.id === regionId && item.organizationId === orgId,
  );
  if (index === -1) {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "Region not found.",
    };
  }

  const normalizedCode = normalizeRegionCode(input.code);
  const duplicateCode = state.regions.some(
    (item) =>
      item.id !== regionId &&
      item.organizationId === orgId &&
      item.code === normalizedCode,
  );
  if (duplicateCode) {
    return {
      ok: false,
      code: "CONFLICT",
      message: "A region with this code already exists in your organization.",
      fieldErrors: { code: "This region code is already in use." },
    };
  }

  const current = state.regions[index];
  const updated: Region = {
    id: current.id,
    organizationId: current.organizationId,
    name: input.name.trim(),
    code: normalizedCode,
  };

  state.regions[index] = updated;
  return { ok: true, data: cloneRegion(updated) };
}

export type DevCityWriteInput = {
  name: string;
  regionId: string;
};

export function createDevCity(
  organizationId: string | null | undefined,
  input: DevCityWriteInput,
): OrganizationServiceResult<City> {
  const state = getState();
  if (!state) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message: "Organization service is not connected yet.",
    };
  }

  const orgId = normalizeOrgId(organizationId);
  if (!orgId || !state.organizations.some((item) => item.id === orgId)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You are not authorized to manage cities for this organization.",
    };
  }

  const region = state.regions.find(
    (item) => item.id === input.regionId && item.organizationId === orgId,
  );
  if (!region) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Selected region does not belong to your organization.",
      fieldErrors: { regionId: "Select a valid region for your organization." },
    };
  }

  const trimmedName = input.name.trim();
  const duplicateName = state.cities.some(
    (item) =>
      item.organizationId === orgId &&
      item.regionId === region.id &&
      item.name.toLowerCase() === trimmedName.toLowerCase(),
  );
  if (duplicateName) {
    return {
      ok: false,
      code: "CONFLICT",
      message: "This city already exists in the selected region.",
      fieldErrors: { name: "City already exists in this region." },
    };
  }

  const city: City = {
    id: `city-${randomUUID()}`,
    organizationId: orgId,
    regionId: region.id,
    name: trimmedName,
  };

  state.cities.push(city);
  return { ok: true, data: cloneCity(city) };
}

export function updateDevCity(
  organizationId: string | null | undefined,
  cityId: string,
  input: DevCityWriteInput,
): OrganizationServiceResult<City> {
  const state = getState();
  if (!state) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message: "Organization service is not connected yet.",
    };
  }

  const orgId = normalizeOrgId(organizationId);
  if (!orgId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Organization identity is required.",
    };
  }

  const index = state.cities.findIndex(
    (item) => item.id === cityId && item.organizationId === orgId,
  );
  if (index === -1) {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "City not found.",
    };
  }

  const region = state.regions.find(
    (item) => item.id === input.regionId && item.organizationId === orgId,
  );
  if (!region) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Selected region does not belong to your organization.",
      fieldErrors: { regionId: "Select a valid region for your organization." },
    };
  }

  const trimmedName = input.name.trim();
  const duplicateName = state.cities.some(
    (item) =>
      item.id !== cityId &&
      item.organizationId === orgId &&
      item.regionId === region.id &&
      item.name.toLowerCase() === trimmedName.toLowerCase(),
  );
  if (duplicateName) {
    return {
      ok: false,
      code: "CONFLICT",
      message: "This city already exists in the selected region.",
      fieldErrors: { name: "City already exists in this region." },
    };
  }

  const current = state.cities[index];
  const updated: City = {
    id: current.id,
    organizationId: current.organizationId,
    regionId: region.id,
    name: trimmedName,
  };

  state.cities[index] = updated;
  return { ok: true, data: cloneCity(updated) };
}
