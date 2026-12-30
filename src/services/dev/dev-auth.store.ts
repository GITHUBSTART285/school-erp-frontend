import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

import { DEMO_BRANCHES } from "@/schemas/students/student.schema";
import type { AuthUser, BranchRef, RoleId } from "@/types/rbac/rbac.types";

/**
 * Deterministic development-only organization ID.
 * Used strictly inside `NODE_ENV === "development"` and never assigned in production.
 */
export const DEV_ORGANIZATION_ID = "org-dev-smrgs";

/**
 * Strictly gated development-only gate.
 * Always returns `false` outside `NODE_ENV === "development"`.
 */
export function isDevAuthEnabled(): boolean {
  return process.env.NODE_ENV === "development";
}

type StoredDevUser = {
  id: string;
  fullName: string;
  email: string;
  mobileNumber: string;
  loginId: string;
  passwordSalt: string;
  passwordHash: string;
  roles: RoleId[];
  organizationId?: string | null;
  authorizedBranchIds: string[];
  assignedRegionIds?: string[];
  branchId: string | null;
  studentId?: string | null;
  linkedStudentIds?: string[];
  isActive: boolean;
  createdAt: string;
};

export const DEV_SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

type StoredDevSession = {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: number;
};

export type DevUserPublic = {
  id: string;
  fullName: string;
  email: string;
  mobileNumber: string;
  loginId: string;
  roles: RoleId[];
  organizationId?: string | null;
  authorizedBranchIds: string[];
  assignedRegionIds?: string[];
  branchId: string | null;
  studentId?: string | null;
  linkedStudentIds?: string[];
  isActive: boolean;
  createdAt: string;
};

const g = globalThis as unknown as {
  __devAuthUsers?: StoredDevUser[];
  __devAuthSessions?: Record<string, StoredDevSession>;
};

const users: StoredDevUser[] = (g.__devAuthUsers ??= []);
const sessions: Record<string, StoredDevSession> = (g.__devAuthSessions ??= {});

function hashPassword(password: string, salt: string): string {
  return scryptSync(password, salt, 64).toString("hex");
}

function verifyPassword(
  password: string,
  salt: string,
  expectedHashHex: string,
): boolean {
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHashHex, "hex");
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

function normalizeRoleLinks(
  roles: readonly RoleId[],
  studentId?: string | null,
  linkedStudentIds?: readonly string[],
): { studentId: string | null; linkedStudentIds: string[] } {
  if (roles.includes("STUDENT")) {
    const trimmed = typeof studentId === "string" ? studentId.trim() : "";
    return {
      studentId: trimmed.length > 0 ? trimmed : null,
      linkedStudentIds: [],
    };
  }
  if (roles.includes("PARENT_GUARDIAN")) {
    const deduped = Array.from(
      new Set(
        (linkedStudentIds ?? [])
          .map((id) => (typeof id === "string" ? id.trim() : ""))
          .filter(Boolean),
      ),
    );
    return {
      studentId: null,
      linkedStudentIds: deduped,
    };
  }
  return { studentId: null, linkedStudentIds: [] };
}

function normalizeAssignedRegionIds(
  roles: readonly RoleId[],
  assignedRegionIds?: readonly string[],
): string[] {
  if (!roles.includes("CITY_REGIONAL_HEAD")) return [];
  return Array.from(
    new Set(
      (assignedRegionIds ?? [])
        .map((id) => (typeof id === "string" ? id.trim() : ""))
        .filter(Boolean),
    ),
  );
}

function toPublicUser(user: StoredDevUser): DevUserPublic {
  const links = normalizeRoleLinks(
    user.roles,
    user.studentId,
    user.linkedStudentIds,
  );
  const assignedRegionIds = normalizeAssignedRegionIds(
    user.roles,
    user.assignedRegionIds,
  );
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    mobileNumber: user.mobileNumber,
    loginId: user.loginId,
    roles: [...user.roles],
    organizationId: user.organizationId ?? DEV_ORGANIZATION_ID,
    authorizedBranchIds: [...user.authorizedBranchIds],
    assignedRegionIds,
    branchId: user.branchId,
    studentId: links.studentId,
    linkedStudentIds: links.linkedStudentIds,
    isActive: user.isActive !== false,
    createdAt: user.createdAt,
  };
}

function revokeUserSessions(userId: string): void {
  for (const [token, session] of Object.entries(sessions)) {
    if (session.userId === userId) {
      delete sessions[token];
    }
  }
}

function toAuthUser(user: StoredDevUser): AuthUser {
  const links = normalizeRoleLinks(
    user.roles,
    user.studentId,
    user.linkedStudentIds,
  );
  const assignedRegionIds = normalizeAssignedRegionIds(
    user.roles,
    user.assignedRegionIds,
  );
  return {
    id: user.id,
    name: user.fullName,
    email: user.email,
    roles: [...user.roles],
    organizationId: user.organizationId ?? DEV_ORGANIZATION_ID,
    authorizedBranchIds: [...user.authorizedBranchIds],
    assignedRegionIds,
    branchId: user.branchId,
    studentId: links.studentId,
    linkedStudentIds: links.linkedStudentIds,
  };
}

/**
 * Reuses the existing DEMO_BRANCHES constants for development-only branch selection.
 * Never invents arbitrary branch or region IDs.
 */
export function getDevBranches(): BranchRef[] {
  if (!isDevAuthEnabled()) return [];
  return DEMO_BRANCHES.map((branchName) => ({
    id: branchName,
    name: branchName,
  }));
}

function isValidActiveSuperAdmin(user: unknown): user is StoredDevUser {
  if (!user || typeof user !== "object") return false;
  const candidate = user as Partial<StoredDevUser>;
  return (
    typeof candidate.id === "string" &&
    candidate.id.trim().length > 0 &&
    typeof candidate.loginId === "string" &&
    candidate.loginId.trim().length > 0 &&
    typeof candidate.email === "string" &&
    candidate.email.trim().length > 0 &&
    typeof candidate.passwordSalt === "string" &&
    candidate.passwordSalt.length > 0 &&
    typeof candidate.passwordHash === "string" &&
    candidate.passwordHash.length > 0 &&
    candidate.isActive !== false &&
    Array.isArray(candidate.roles) &&
    candidate.roles.includes("SUPER_GROUP_ADMIN")
  );
}

export function hasDevSuperAdmin(): boolean {
  if (!isDevAuthEnabled()) return false;
  return users.some(isValidActiveSuperAdmin);
}

export type DevStoreErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "VALIDATION"
  | "UNAVAILABLE";

export type CreateDevUserResult =
  | { ok: true; user: DevUserPublic }
  | {
      ok: false;
      code?: DevStoreErrorCode;
      message: string;
      fieldErrors?: Record<string, string>;
    };

export function createDevSuperAdmin(input: {
  fullName: string;
  email: string;
  mobileNumber: string;
  loginId: string;
  password: string;
}): CreateDevUserResult {
  if (!isDevAuthEnabled()) {
    return { ok: false, message: "Initial setup service is not connected yet." };
  }
  if (hasDevSuperAdmin()) {
    return {
      ok: false,
      message: "Initial Super Admin has already been created. Please sign in instead.",
    };
  }

  const normalizedEmail = input.email.trim().toLowerCase();
  const normalizedLoginId = input.loginId.trim().toLowerCase();

  if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return {
      ok: false,
      message: "An account with this email address already exists.",
      fieldErrors: { email: "This email address is already registered." },
    };
  }

  if (users.some((u) => u.loginId.toLowerCase() === normalizedLoginId)) {
    return {
      ok: false,
      message: "An account with this Login ID already exists.",
      fieldErrors: { loginId: "This Login ID is already registered." },
    };
  }

  const salt = randomBytes(16).toString("hex");
  const branchIds = getDevBranches().map((branch) => branch.id);
  const record: StoredDevUser = {
    id: randomBytes(16).toString("hex"),
    fullName: input.fullName.trim(),
    email: normalizedEmail,
    mobileNumber: input.mobileNumber.trim(),
    loginId: input.loginId.trim(),
    passwordSalt: salt,
    passwordHash: hashPassword(input.password, salt),
    roles: ["SUPER_GROUP_ADMIN"],
    organizationId: DEV_ORGANIZATION_ID,
    authorizedBranchIds: branchIds,
    branchId: branchIds[0] ?? null,
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  users.unshift(record);
  return { ok: true, user: toPublicUser(record) };
}

export function registerDevUser(input: {
  fullName: string;
  email: string;
  mobileNumber: string;
  loginId: string;
  password: string;
  roles: readonly RoleId[];
  branchId: string;
  assignedRegionIds?: readonly string[];
  studentId?: string | null;
  linkedStudentIds?: readonly string[];
}): CreateDevUserResult {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      message: "User registration service is not connected yet. No account was created.",
    };
  }

  if (input.roles.length !== 1) {
    return {
      ok: false,
      message: "Assign exactly one role to each user.",
      fieldErrors: { roles: "Select exactly one role." },
    };
  }

  const normalizedEmail = input.email.trim().toLowerCase();
  const normalizedLoginId = input.loginId.trim().toLowerCase();

  if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return {
      ok: false,
      message: "An account with this email address already exists.",
      fieldErrors: { email: "This email address is already registered." },
    };
  }

  if (users.some((u) => u.loginId.toLowerCase() === normalizedLoginId)) {
    return {
      ok: false,
      message: "An account with this Login ID already exists.",
      fieldErrors: { loginId: "This Login ID is already registered." },
    };
  }

  const links = normalizeRoleLinks(
    input.roles,
    input.studentId,
    input.linkedStudentIds,
  );
  if (
    links.studentId &&
    input.roles.includes("STUDENT") &&
    hasActiveStudentAccountLink(links.studentId, DEV_ORGANIZATION_ID)
  ) {
    return {
      ok: false,
      code: "CONFLICT",
      message: "Another active student account is already linked to this student.",
      fieldErrors: {
        studentId: "This student already has an active login account.",
      },
    };
  }

  const salt = randomBytes(16).toString("hex");
  const isSuperAdmin = input.roles.includes("SUPER_GROUP_ADMIN");
  const record: StoredDevUser = {
    id: randomBytes(16).toString("hex"),
    fullName: input.fullName.trim(),
    email: normalizedEmail,
    mobileNumber: input.mobileNumber.trim(),
    loginId: input.loginId.trim(),
    passwordSalt: salt,
    passwordHash: hashPassword(input.password, salt),
    roles: [...input.roles],
    organizationId: DEV_ORGANIZATION_ID,
    authorizedBranchIds: isSuperAdmin ? [input.branchId] : [],
    assignedRegionIds: normalizeAssignedRegionIds(
      input.roles,
      input.assignedRegionIds,
    ),
    branchId: input.branchId,
    studentId: links.studentId,
    linkedStudentIds: links.linkedStudentIds,
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  users.unshift(record);
  return { ok: true, user: toPublicUser(record) };
}

export function verifyDevCredentials(
  identifier: string,
  password: string,
): AuthUser | null {
  if (!isDevAuthEnabled()) return null;
  const normalized = identifier.trim().toLowerCase();
  if (!normalized || !password) return null;

  const found = users.find(
    (user) =>
      user.email.toLowerCase() === normalized ||
      user.loginId.toLowerCase() === normalized,
  );
  if (!found || found.isActive === false) return null;
  if (!verifyPassword(password, found.passwordSalt, found.passwordHash)) {
    return null;
  }
  return toAuthUser(found);
}

export function createDevSession(
  userId: string,
  ttlMs: number = DEV_SESSION_TTL_MS,
): string | null {
  if (!isDevAuthEnabled()) return null;
  const user = users.find((item) => item.id === userId);
  if (!user || user.isActive === false) return null;
  const now = Date.now();
  const token = randomBytes(32).toString("hex");
  sessions[token] = {
    token,
    userId,
    createdAt: new Date(now).toISOString(),
    expiresAt: now + Math.max(0, ttlMs),
  };
  return token;
}

export function isDevSessionExpired(token: string | undefined): boolean {
  if (!isDevAuthEnabled() || !token) return false;
  const session = sessions[token];
  if (!session) return false;
  return Date.now() >= session.expiresAt;
}

export function getDevUserBySessionToken(
  token: string | undefined,
): AuthUser | null {
  if (!isDevAuthEnabled() || !token) return null;
  const session = sessions[token];
  if (!session) return null;
  if (Date.now() >= session.expiresAt) {
    delete sessions[token];
    return null;
  }
  const user = users.find((item) => item.id === session.userId);
  if (!user || user.isActive === false) {
    delete sessions[token];
    return null;
  }
  return toAuthUser(user);
}

export function deleteDevSession(token: string | undefined): void {
  if (!isDevAuthEnabled() || !token) return;
  delete sessions[token];
}

export type DevSessionSummary = {
  /** Opaque non-secret reference derived from SHA-256 of the session token. */
  sessionId: string;
  userId: string;
  fullName: string;
  loginId: string;
  email: string;
  roles: RoleId[];
  branchId: string | null;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
};

function toOpaqueSessionId(token: string): string {
  return createHash("sha256").update(token).digest("hex").slice(0, 16);
}

export function listDevSessions(
  organizationId: string | null | undefined,
  currentToken?: string,
): DevSessionSummary[] {
  if (!isDevAuthEnabled()) return [];
  const orgId = typeof organizationId === "string" ? organizationId.trim() : "";
  if (!orgId) return [];

  const now = Date.now();
  const active: DevSessionSummary[] = [];
  for (const [token, session] of Object.entries(sessions)) {
    if (now >= session.expiresAt) {
      delete sessions[token];
      continue;
    }
    const user = users.find((item) => item.id === session.userId);
    if (!user || user.isActive === false) {
      delete sessions[token];
      continue;
    }
    if ((user.organizationId ?? "").trim() !== orgId) {
      continue;
    }
    active.push({
      sessionId: toOpaqueSessionId(token),
      userId: user.id,
      fullName: user.fullName,
      loginId: user.loginId,
      email: user.email,
      roles: [...user.roles],
      branchId: user.branchId,
      createdAt: session.createdAt,
      expiresAt: new Date(session.expiresAt).toISOString(),
      isCurrent: Boolean(currentToken && token === currentToken),
    });
  }

  return active.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function revokeDevSessionById(
  sessionId: string,
  organizationId: string | null | undefined,
  currentToken?: string,
):
  | { ok: true }
  | { ok: false; code: "FORBIDDEN" | "NOT_FOUND" | "UNAVAILABLE"; message: string } {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message: "Session management service is not connected yet.",
    };
  }
  const orgId = typeof organizationId === "string" ? organizationId.trim() : "";
  if (!orgId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Organization identity is required.",
    };
  }

  const target = Object.entries(sessions).find(
    ([token]) => toOpaqueSessionId(token) === sessionId,
  );
  if (!target) {
    return { ok: false, code: "NOT_FOUND", message: "Session not found." };
  }

  const [token, session] = target;
  const user = users.find((item) => item.id === session.userId);
  if (!user || (user.organizationId ?? "").trim() !== orgId) {
    return { ok: false, code: "NOT_FOUND", message: "Session not found." };
  }
  if (currentToken && token === currentToken) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Use Logout in the header to end your current session.",
    };
  }

  delete sessions[token];
  return { ok: true };
}

function normalizeOrgId(
  organizationId: string | null | undefined,
): string | null {
  if (typeof organizationId !== "string") return null;
  const trimmed = organizationId.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function belongsToOrg(
  user: StoredDevUser,
  organizationId: string,
): boolean {
  return (user.organizationId ?? "").trim() === organizationId;
}

export function hasActiveStudentAccountLink(
  studentId: string,
  organizationId: string | null | undefined,
  excludeUserId?: string,
): boolean {
  if (!isDevAuthEnabled()) return false;
  const orgId = normalizeOrgId(organizationId);
  const trimmed = studentId.trim();
  if (!orgId || !trimmed) return false;
  return users.some(
    (item) =>
      item.id !== excludeUserId &&
      belongsToOrg(item, orgId) &&
      item.isActive !== false &&
      item.roles.includes("STUDENT") &&
      (item.studentId ?? "").trim() === trimmed,
  );
}

export type ActiveStudentAccountLink = {
  id: string;
  branchId: string | null;
};

export type ActiveStudentAccountLinksResult =
  | { ok: true; links: ActiveStudentAccountLink[] }
  | { ok: false; code: DevStoreErrorCode; message: string };

export type SyncStudentAccountBranchResult =
  | { ok: true; updatedUserId: string | null }
  | { ok: false; code: DevStoreErrorCode; message: string };

function findActiveStudentUserIndices(
  studentId: string,
  organizationId: string,
): number[] {
  const trimmed = studentId.trim();
  if (!trimmed) return [];
  const matches: number[] = [];
  for (let i = 0; i < users.length; i += 1) {
    const item = users[i];
    if (
      belongsToOrg(item, organizationId) &&
      item.isActive !== false &&
      item.roles.includes("STUDENT") &&
      (item.studentId ?? "").trim() === trimmed
    ) {
      matches.push(i);
    }
  }
  return matches;
}

export function getActiveStudentAccountLinks(
  studentId: string,
  organizationId: string | null | undefined,
): ActiveStudentAccountLinksResult {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message: "User account store is not connected yet.",
    };
  }
  const orgId = normalizeOrgId(organizationId);
  if (!orgId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Organization identity is missing. Access denied.",
    };
  }
  const indices = findActiveStudentUserIndices(studentId, orgId);
  return {
    ok: true,
    links: indices.map((idx) => ({
      id: users[idx].id,
      branchId: users[idx].branchId,
    })),
  };
}

export function syncDevStudentAccountBranch(
  studentId: string,
  targetBranchId: string,
  organizationId: string | null | undefined,
): SyncStudentAccountBranchResult {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message: "User account store is not connected yet.",
    };
  }
  const orgId = normalizeOrgId(organizationId);
  if (!orgId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Organization identity is missing. Access denied.",
    };
  }
  const trimmedBranch = targetBranchId.trim();
  if (!trimmedBranch) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Target branch is required.",
    };
  }
  const indices = findActiveStudentUserIndices(studentId, orgId);
  if (indices.length === 0) {
    return { ok: true, updatedUserId: null };
  }
  if (indices.length > 1) {
    return {
      ok: false,
      code: "CONFLICT",
      message:
        "Multiple active student accounts are linked to this student. Resolve duplicates before transferring.",
    };
  }
  const idx = indices[0];
  users[idx] = {
    ...users[idx],
    branchId: trimmedBranch,
  };
  return { ok: true, updatedUserId: users[idx].id };
}

export type DeactivateStudentAccountResult =
  | { ok: true; deactivatedUserId: string | null }
  | { ok: false; code: DevStoreErrorCode; message: string };

export function deactivateDevStudentAccount(
  studentId: string,
  organizationId: string | null | undefined,
): DeactivateStudentAccountResult {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message: "User account store is not connected yet.",
    };
  }
  const orgId = normalizeOrgId(organizationId);
  if (!orgId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Organization identity is missing. Access denied.",
    };
  }
  const indices = findActiveStudentUserIndices(studentId, orgId);
  if (indices.length === 0) {
    return { ok: true, deactivatedUserId: null };
  }
  if (indices.length > 1) {
    return {
      ok: false,
      code: "CONFLICT",
      message:
        "Multiple active student accounts are linked to this student. Resolve duplicates before archiving.",
    };
  }
  const idx = indices[0];
  users[idx] = {
    ...users[idx],
    isActive: false,
  };
  revokeUserSessions(users[idx].id);
  return { ok: true, deactivatedUserId: users[idx].id };
}

export function listDevUsers(
  organizationId: string | null | undefined,
): DevUserPublic[] {
  if (!isDevAuthEnabled()) return [];
  const orgId = normalizeOrgId(organizationId);
  if (!orgId) return [];
  return users.filter((item) => belongsToOrg(item, orgId)).map(toPublicUser);
}

export function getDevUserById(
  id: string,
  organizationId: string | null | undefined,
): DevUserPublic | null {
  if (!isDevAuthEnabled()) return null;
  const orgId = normalizeOrgId(organizationId);
  if (!orgId) return null;
  const found = users.find((item) => item.id === id && belongsToOrg(item, orgId));
  return found ? toPublicUser(found) : null;
}

export function updateDevUser(
  id: string,
  input: {
    fullName: string;
    email: string;
    mobileNumber: string;
    loginId: string;
    roles: readonly RoleId[];
    branchId: string;
    assignedRegionIds?: readonly string[];
    studentId?: string | null;
    linkedStudentIds?: readonly string[];
  },
  organizationId: string | null | undefined,
): CreateDevUserResult {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message: "User management service is not connected yet.",
    };
  }

  const orgId = normalizeOrgId(organizationId);
  if (!orgId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Organization identity is missing. Access denied.",
    };
  }

  const index = users.findIndex(
    (item) => item.id === id && belongsToOrg(item, orgId),
  );
  if (index === -1) {
    return { ok: false, code: "NOT_FOUND", message: "User not found." };
  }

  if (input.roles.length !== 1) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Assign exactly one role to each user.",
      fieldErrors: { roles: "Select exactly one role." },
    };
  }

  const current = users[index];
  const normalizedEmail = input.email.trim().toLowerCase();
  const normalizedLoginId = input.loginId.trim().toLowerCase();

  if (
    users.some(
      (item) => item.id !== id && item.email.toLowerCase() === normalizedEmail,
    )
  ) {
    return {
      ok: false,
      code: "CONFLICT",
      message: "An account with this email address already exists.",
      fieldErrors: { email: "This email address is already registered." },
    };
  }

  if (
    users.some(
      (item) =>
        item.id !== id && item.loginId.toLowerCase() === normalizedLoginId,
    )
  ) {
    return {
      ok: false,
      code: "CONFLICT",
      message: "An account with this Login ID already exists.",
      fieldErrors: { loginId: "This Login ID is already registered." },
    };
  }

  const wasSuperAdmin = current.roles.includes("SUPER_GROUP_ADMIN");
  const isNowSuperAdmin = input.roles.includes("SUPER_GROUP_ADMIN");
  if (
    wasSuperAdmin &&
    !isNowSuperAdmin &&
    current.isActive !== false &&
    users.filter(
      (item) =>
        item.id !== id &&
        belongsToOrg(item, orgId) &&
        item.isActive !== false &&
        item.roles.includes("SUPER_GROUP_ADMIN"),
    ).length === 0
  ) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Cannot remove Super / Group Admin from the last active administrator.",
      fieldErrors: {
        roles: "Keep at least one active Super / Group Admin account.",
      },
    };
  }

  const nextLinks = normalizeRoleLinks(
    input.roles,
    input.studentId !== undefined ? input.studentId : current.studentId,
    input.linkedStudentIds !== undefined
      ? input.linkedStudentIds
      : current.linkedStudentIds,
  );
  if (
    nextLinks.studentId &&
    input.roles.includes("STUDENT") &&
    hasActiveStudentAccountLink(nextLinks.studentId, orgId, id)
  ) {
    return {
      ok: false,
      code: "CONFLICT",
      message: "Another active student account is already linked to this student.",
      fieldErrors: {
        studentId: "This student already has an active login account.",
      },
    };
  }

  users[index] = {
    ...current,
    fullName: input.fullName.trim(),
    email: normalizedEmail,
    mobileNumber: input.mobileNumber.trim(),
    loginId: input.loginId.trim(),
    roles: [...input.roles],
    authorizedBranchIds: isNowSuperAdmin
      ? Array.from(new Set([...current.authorizedBranchIds, input.branchId]))
      : [],
    assignedRegionIds: normalizeAssignedRegionIds(
      input.roles,
      input.assignedRegionIds !== undefined
        ? input.assignedRegionIds
        : current.assignedRegionIds,
    ),
    branchId: input.branchId,
    studentId: nextLinks.studentId,
    linkedStudentIds: nextLinks.linkedStudentIds,
  };

  return { ok: true, user: toPublicUser(users[index]) };
}

export function resetDevUserPassword(
  id: string,
  newPassword: string,
  organizationId: string | null | undefined,
):
  | { ok: true }
  | { ok: false; code?: DevStoreErrorCode; message: string } {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message: "User management service is not connected yet.",
    };
  }

  const orgId = normalizeOrgId(organizationId);
  if (!orgId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Organization identity is missing. Access denied.",
    };
  }

  const index = users.findIndex(
    (item) => item.id === id && belongsToOrg(item, orgId),
  );
  if (index === -1) {
    return { ok: false, code: "NOT_FOUND", message: "User not found." };
  }

  const salt = randomBytes(16).toString("hex");
  users[index] = {
    ...users[index],
    passwordSalt: salt,
    passwordHash: hashPassword(newPassword, salt),
  };
  revokeUserSessions(id);
  return { ok: true };
}

export function setDevUserActive(
  id: string,
  isActive: boolean,
  organizationId: string | null | undefined,
): CreateDevUserResult {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message: "User management service is not connected yet.",
    };
  }

  const orgId = normalizeOrgId(organizationId);
  if (!orgId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Organization identity is missing. Access denied.",
    };
  }

  const index = users.findIndex(
    (item) => item.id === id && belongsToOrg(item, orgId),
  );
  if (index === -1) {
    return { ok: false, code: "NOT_FOUND", message: "User not found." };
  }

  const current = users[index];
  if (
    isActive &&
    current.roles.includes("STUDENT") &&
    (current.studentId ?? "").trim().length > 0 &&
    hasActiveStudentAccountLink(current.studentId ?? "", orgId, id)
  ) {
    return {
      ok: false,
      code: "CONFLICT",
      message: "Another active student account is already linked to this student.",
    };
  }
  if (
    !isActive &&
    current.roles.includes("SUPER_GROUP_ADMIN") &&
    current.isActive !== false &&
    users.filter(
      (item) =>
        item.id !== id &&
        belongsToOrg(item, orgId) &&
        item.isActive !== false &&
        item.roles.includes("SUPER_GROUP_ADMIN"),
    ).length === 0
  ) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Cannot deactivate the last active Super / Group Admin account.",
    };
  }

  users[index] = {
    ...current,
    isActive,
  };

  if (!isActive) {
    revokeUserSessions(id);
  }

  return { ok: true, user: toPublicUser(users[index]) };
}
