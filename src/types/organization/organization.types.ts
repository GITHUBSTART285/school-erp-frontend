/**
 * Organization & Branch domain models for multi-city, single-owner School ERP.
 *
 * Hierarchy:
 *   Organization (1) -> Regions (N) -> Cities (N) -> Branches (N)
 *
 * Every Branch carries an immutable `id` and a mandatory `organizationId`
 * tenant ownership key. Display names are mutable and must never be used as IDs.
 */

export type BranchStatus = "active" | "inactive";

export type OrganizationAddress = BranchAddress & {
  city?: string;
  state?: string;
};

export type OrganizationContact = BranchContact;

export type Organization = {
  readonly id: string;
  name: string;
  code: string;
  address?: OrganizationAddress;
  contact?: OrganizationContact;
  isActive: boolean;
  readonly createdAt: string;
  updatedAt: string;
};

export type Region = {
  readonly id: string;
  readonly organizationId: string;
  name: string;
  code: string;
};

export type City = {
  readonly id: string;
  readonly organizationId: string;
  regionId: string;
  name: string;
};

export type BranchAddress = {
  line1?: string;
  line2?: string;
  postalCode?: string;
};

export type BranchContact = {
  phone?: string;
  email?: string;
};

export type Branch = {
  readonly id: string;
  readonly organizationId: string;
  name: string;
  code: string;
  cityId: string;
  regionId: string;
  address?: BranchAddress;
  contact?: BranchContact;
  isActive: boolean;
  readonly createdAt: string;
  updatedAt: string;
};

export type OrganizationErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "VALIDATION"
  | "UNAVAILABLE";

export type OrganizationServiceResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      code: OrganizationErrorCode;
      message: string;
      fieldErrors?: Record<string, string>;
    };
