/**
 * Phase 1 — Super Admin Central School Settings, Academic Years,
 * Central Policies, and Branch Policy Overrides.
 *
 * Tenant rule: every record is scoped by immutable `organizationId`.
 * Policy rule: locked central policies (`isLocked: true`) cannot be overridden
 * by any branch. Only explicitly documented overrideable policy keys permit
 * local branch overrides (holidays, education_board, fee_slabs, tax_rules,
 * transport_routes).
 */

export type PolicyKey =
  | "holidays"
  | "education_board"
  | "fee_slabs"
  | "tax_rules"
  | "transport_routes"
  | "security_single_role"
  | "audit_retention";

export const OVERRIDEABLE_POLICY_KEYS = [
  "holidays",
  "education_board",
  "fee_slabs",
  "tax_rules",
  "transport_routes",
] as const satisfies readonly PolicyKey[];

export type OverrideablePolicyKey = (typeof OVERRIDEABLE_POLICY_KEYS)[number];

export type CentralSchoolSettings = {
  readonly organizationId: string;
  timezone: "Asia/Kolkata";
  currency: "INR";
  educationBoard: "CBSE" | "ICSE" | "State Board" | "IB" | "Other";
  dateFormat: "DD/MM/YYYY" | "YYYY-MM-DD";
  weekStartDay: "Monday" | "Sunday";
  attendanceCutOffTime: string; // HH:MM (24-hour)
  updatedAt: string;
};

export type AcademicYearStatus = "active" | "upcoming" | "closed";

export type AcademicYear = {
  readonly id: string;
  readonly organizationId: string;
  label: string; // e.g. "2026-27"
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  status: AcademicYearStatus;
  isLocked: boolean;
  readonly createdAt: string;
  updatedAt: string;
};

export type CentralPolicy = {
  readonly key: PolicyKey;
  readonly organizationId: string;
  title: string;
  description: string;
  value: string;
  /** Whether the specification allows branch-level overrides when unlocked. */
  readonly allowBranchOverride: boolean;
  /** When locked centrally, branch overrides are strictly prohibited. */
  isLocked: boolean;
  updatedAt: string;
};

export type BranchPolicyOverride = {
  readonly id: string;
  readonly organizationId: string;
  readonly branchId: string;
  readonly policyKey: PolicyKey;
  value: string;
  reason: string;
  updatedAt: string;
};

export type SchoolConfigSnapshot = {
  settings: CentralSchoolSettings;
  academicYears: AcademicYear[];
  policies: CentralPolicy[];
  overrides: BranchPolicyOverride[];
};
