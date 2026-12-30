import { randomUUID } from "node:crypto";

import {
  DEV_ORGANIZATION_ID,
  isDevAuthEnabled,
} from "@/services/dev/dev-auth.store";
import { getDevBranchById } from "@/services/dev/dev-organization.store";
import type { OrganizationServiceResult } from "@/types/organization/organization.types";
import type {
  AcademicYear,
  BranchPolicyOverride,
  CentralPolicy,
  CentralSchoolSettings,
  PolicyKey,
  SchoolConfigSnapshot,
} from "@/types/settings/school-config.types";

/**
 * Isolated development-only in-memory store for Phase 1 School Settings,
 * Academic Years, Central Policies, and Branch Policy Overrides.
 *
 * - Strictly gated by `isDevAuthEnabled()`.
 * - Never used in production builds.
 * - Every read and write is strictly scoped by `organizationId`.
 */

const SEED_TS = "2026-04-01T00:00:00.000Z";

type DevSchoolConfigState = {
  settingsByOrg: Record<string, CentralSchoolSettings>;
  academicYears: AcademicYear[];
  policies: CentralPolicy[];
  overrides: BranchPolicyOverride[];
};

const g = globalThis as unknown as {
  __devSchoolConfigState?: DevSchoolConfigState;
};

function createInitialState(): DevSchoolConfigState {
  return {
    settingsByOrg: {
      [DEV_ORGANIZATION_ID]: {
        organizationId: DEV_ORGANIZATION_ID,
        timezone: "Asia/Kolkata",
        currency: "INR",
        educationBoard: "CBSE",
        dateFormat: "DD/MM/YYYY",
        weekStartDay: "Monday",
        attendanceCutOffTime: "10:00",
        updatedAt: SEED_TS,
      },
    },
    academicYears: [
      {
        id: "ay-dev-2025-26",
        organizationId: DEV_ORGANIZATION_ID,
        label: "2025-26",
        startDate: "2025-04-01",
        endDate: "2026-03-31",
        status: "closed",
        isLocked: true,
        createdAt: SEED_TS,
        updatedAt: SEED_TS,
      },
      {
        id: "ay-dev-2026-27",
        organizationId: DEV_ORGANIZATION_ID,
        label: "2026-27",
        startDate: "2026-04-01",
        endDate: "2027-03-31",
        status: "active",
        isLocked: false,
        createdAt: SEED_TS,
        updatedAt: SEED_TS,
      },
    ],
    policies: [
      {
        key: "holidays",
        organizationId: DEV_ORGANIZATION_ID,
        title: "Holiday Calendar",
        description: "Baseline school holidays; branches may adapt local festival dates.",
        value: "Central Academic Holiday Calendar 2026-27 (Demo)",
        allowBranchOverride: true,
        isLocked: false,
        updatedAt: SEED_TS,
      },
      {
        key: "education_board",
        organizationId: DEV_ORGANIZATION_ID,
        title: "Education Board Rules",
        description: "Default curriculum and board compliance rules per campus.",
        value: "CBSE Affiliation Guidelines",
        allowBranchOverride: true,
        isLocked: false,
        updatedAt: SEED_TS,
      },
      {
        key: "fee_slabs",
        organizationId: DEV_ORGANIZATION_ID,
        title: "Fee Slabs",
        description: "Approved fee structure bands; local city adjustments allowed when unlocked.",
        value: "Central Fee Band Policy (Demo)",
        allowBranchOverride: true,
        isLocked: false,
        updatedAt: SEED_TS,
      },
      {
        key: "tax_rules",
        organizationId: DEV_ORGANIZATION_ID,
        title: "Tax Rules",
        description: "Applicable statutory tax treatment across campuses.",
        value: "Exempt Educational Services (Verify with backend)",
        allowBranchOverride: true,
        isLocked: false,
        updatedAt: SEED_TS,
      },
      {
        key: "transport_routes",
        organizationId: DEV_ORGANIZATION_ID,
        title: "Transport Route Policy",
        description: "City-specific routing and stop rules for campus transport.",
        value: "Branch-managed route scheduling (Demo)",
        allowBranchOverride: true,
        isLocked: false,
        updatedAt: SEED_TS,
      },
      {
        key: "security_single_role",
        organizationId: DEV_ORGANIZATION_ID,
        title: "Single-Role Security Policy",
        description: "Central security rule: one assigned role per user; managed by Super Admin only.",
        value: "Enforced centrally (1 role per user)",
        allowBranchOverride: false,
        isLocked: true,
        updatedAt: SEED_TS,
      },
      {
        key: "audit_retention",
        organizationId: DEV_ORGANIZATION_ID,
        title: "Audit Log Retention",
        description: "Central compliance policy; branch users cannot alter or override.",
        value: "Immutable backend retention required",
        allowBranchOverride: false,
        isLocked: true,
        updatedAt: SEED_TS,
      },
    ],
    overrides: [],
  };
}

function getState(): DevSchoolConfigState | null {
  if (!isDevAuthEnabled()) return null;
  if (!g.__devSchoolConfigState) {
    g.__devSchoolConfigState = createInitialState();
  }
  return g.__devSchoolConfigState;
}

function normOrg(orgId: string | null | undefined): string | null {
  if (typeof orgId !== "string") return null;
  const trimmed = orgId.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function getDevSchoolConfig(
  organizationId: string | null | undefined,
): SchoolConfigSnapshot | null {
  const state = getState();
  const orgId = normOrg(organizationId);
  if (!state || !orgId) return null;
  const settings = state.settingsByOrg[orgId];
  if (!settings) return null;

  return {
    settings: { ...settings },
    academicYears: state.academicYears
      .filter((item) => item.organizationId === orgId)
      .sort((a, b) => b.startDate.localeCompare(a.startDate))
      .map((item) => ({ ...item })),
    policies: state.policies
      .filter((item) => item.organizationId === orgId)
      .map((item) => ({ ...item })),
    overrides: state.overrides
      .filter((item) => item.organizationId === orgId)
      .map((item) => ({ ...item })),
  };
}

export function updateDevCentralSettings(
  organizationId: string | null | undefined,
  input: {
    educationBoard: CentralSchoolSettings["educationBoard"];
    dateFormat: CentralSchoolSettings["dateFormat"];
    weekStartDay: CentralSchoolSettings["weekStartDay"];
    attendanceCutOffTime: string;
  },
): OrganizationServiceResult<CentralSchoolSettings> {
  const state = getState();
  if (!state) {
    return { ok: false, code: "UNAVAILABLE", message: "Settings service is not connected yet." };
  }
  const orgId = normOrg(organizationId);
  if (!orgId) {
    return { ok: false, code: "FORBIDDEN", message: "Organization identity is required." };
  }
  const current = state.settingsByOrg[orgId];
  if (!current) {
    return { ok: false, code: "NOT_FOUND", message: "Organization settings not found." };
  }

  const updated: CentralSchoolSettings = {
    organizationId: current.organizationId,
    timezone: current.timezone,
    currency: current.currency,
    educationBoard: input.educationBoard,
    dateFormat: input.dateFormat,
    weekStartDay: input.weekStartDay,
    attendanceCutOffTime: input.attendanceCutOffTime,
    updatedAt: new Date().toISOString(),
  };
  state.settingsByOrg[orgId] = updated;
  return { ok: true, data: { ...updated } };
}

export function createDevAcademicYear(
  organizationId: string | null | undefined,
  input: { label: string; startDate: string; endDate: string },
): OrganizationServiceResult<AcademicYear> {
  const state = getState();
  if (!state) {
    return { ok: false, code: "UNAVAILABLE", message: "Academic year service is not connected yet." };
  }
  const orgId = normOrg(organizationId);
  if (!orgId || !state.settingsByOrg[orgId]) {
    return { ok: false, code: "FORBIDDEN", message: "Organization identity is required." };
  }

  if (
    state.academicYears.some(
      (item) => item.organizationId === orgId && item.label === input.label,
    )
  ) {
    return {
      ok: false,
      code: "CONFLICT",
      message: "An academic year with this label already exists.",
      fieldErrors: { label: "Academic year already exists." },
    };
  }

  const now = new Date().toISOString();
  const created: AcademicYear = {
    id: `ay-${randomUUID()}`,
    organizationId: orgId,
    label: input.label,
    startDate: input.startDate,
    endDate: input.endDate,
    status: "upcoming",
    isLocked: false,
    createdAt: now,
    updatedAt: now,
  };
  state.academicYears.push(created);
  return { ok: true, data: { ...created } };
}

export function activateDevAcademicYear(
  organizationId: string | null | undefined,
  academicYearId: string,
): OrganizationServiceResult<AcademicYear> {
  const state = getState();
  if (!state) {
    return { ok: false, code: "UNAVAILABLE", message: "Academic year service is not connected yet." };
  }
  const orgId = normOrg(organizationId);
  if (!orgId) {
    return { ok: false, code: "FORBIDDEN", message: "Organization identity is required." };
  }

  const target = state.academicYears.find(
    (item) => item.id === academicYearId && item.organizationId === orgId,
  );
  if (!target) {
    return { ok: false, code: "NOT_FOUND", message: "Academic year not found." };
  }
  if (target.isLocked) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Locked or closed academic years cannot be reactivated.",
    };
  }

  const now = new Date().toISOString();
  for (const year of state.academicYears) {
    if (year.organizationId !== orgId) continue;
    if (year.id === target.id) {
      year.status = "active";
      year.updatedAt = now;
    } else if (year.status === "active") {
      year.status = "closed";
      year.updatedAt = now;
    }
  }
  return { ok: true, data: { ...target } };
}

export function lockDevAcademicYear(
  organizationId: string | null | undefined,
  academicYearId: string,
): OrganizationServiceResult<AcademicYear> {
  const state = getState();
  if (!state) {
    return { ok: false, code: "UNAVAILABLE", message: "Academic year service is not connected yet." };
  }
  const orgId = normOrg(organizationId);
  if (!orgId) {
    return { ok: false, code: "FORBIDDEN", message: "Organization identity is required." };
  }

  const target = state.academicYears.find(
    (item) => item.id === academicYearId && item.organizationId === orgId,
  );
  if (!target) {
    return { ok: false, code: "NOT_FOUND", message: "Academic year not found." };
  }
  if (target.status === "active") {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Activate another academic year before locking the active year.",
    };
  }

  target.isLocked = true;
  target.status = "closed";
  target.updatedAt = new Date().toISOString();
  return { ok: true, data: { ...target } };
}

export function updateDevCentralPolicy(
  organizationId: string | null | undefined,
  input: { key: PolicyKey; value: string; isLocked: boolean },
): OrganizationServiceResult<CentralPolicy> {
  const state = getState();
  if (!state) {
    return { ok: false, code: "UNAVAILABLE", message: "Policy service is not connected yet." };
  }
  const orgId = normOrg(organizationId);
  if (!orgId) {
    return { ok: false, code: "FORBIDDEN", message: "Organization identity is required." };
  }

  const policy = state.policies.find(
    (item) => item.organizationId === orgId && item.key === input.key,
  );
  if (!policy) {
    return { ok: false, code: "NOT_FOUND", message: "Policy not found." };
  }

  if (!policy.allowBranchOverride && !input.isLocked) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "This central governance policy must remain locked.",
    };
  }

  policy.value = input.value.trim();
  policy.isLocked = policy.allowBranchOverride ? input.isLocked : true;
  policy.updatedAt = new Date().toISOString();
  return { ok: true, data: { ...policy } };
}

export function upsertDevBranchPolicyOverride(
  organizationId: string | null | undefined,
  input: { branchId: string; policyKey: PolicyKey; value: string; reason: string },
): OrganizationServiceResult<BranchPolicyOverride> {
  const state = getState();
  if (!state) {
    return { ok: false, code: "UNAVAILABLE", message: "Policy service is not connected yet." };
  }
  const orgId = normOrg(organizationId);
  if (!orgId) {
    return { ok: false, code: "FORBIDDEN", message: "Organization identity is required." };
  }

  const branch = getDevBranchById(orgId, input.branchId);
  if (!branch) {
    return { ok: false, code: "NOT_FOUND", message: "Branch not found in your organization." };
  }

  const policy = state.policies.find(
    (item) => item.organizationId === orgId && item.key === input.policyKey,
  );
  if (!policy) {
    return { ok: false, code: "NOT_FOUND", message: "Policy not found." };
  }

  if (!policy.allowBranchOverride || policy.isLocked) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "This central policy is locked and cannot be overridden by a branch.",
    };
  }

  const existing = state.overrides.find(
    (item) =>
      item.organizationId === orgId &&
      item.branchId === branch.id &&
      item.policyKey === policy.key,
  );
  const now = new Date().toISOString();
  if (existing) {
    existing.value = input.value.trim();
    existing.reason = input.reason.trim();
    existing.updatedAt = now;
    return { ok: true, data: { ...existing } };
  }

  const created: BranchPolicyOverride = {
    id: `ovr-${randomUUID()}`,
    organizationId: orgId,
    branchId: branch.id,
    policyKey: policy.key,
    value: input.value.trim(),
    reason: input.reason.trim(),
    updatedAt: now,
  };
  state.overrides.push(created);
  return { ok: true, data: { ...created } };
}

export function deleteDevBranchPolicyOverride(
  organizationId: string | null | undefined,
  overrideId: string,
): OrganizationServiceResult<{ id: string }> {
  const state = getState();
  if (!state) {
    return { ok: false, code: "UNAVAILABLE", message: "Policy service is not connected yet." };
  }
  const orgId = normOrg(organizationId);
  if (!orgId) {
    return { ok: false, code: "FORBIDDEN", message: "Organization identity is required." };
  }

  const idx = state.overrides.findIndex(
    (item) => item.id === overrideId && item.organizationId === orgId,
  );
  if (idx === -1) {
    return { ok: false, code: "NOT_FOUND", message: "Branch override not found." };
  }

  state.overrides.splice(idx, 1);
  return { ok: true, data: { id: overrideId } };
}
