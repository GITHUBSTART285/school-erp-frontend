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
  branchId: string | null;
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
  branchId: string | null;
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

function toPublicUser(user: StoredDevUser): DevUserPublic {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    mobileNumber: user.mobileNumber,
    loginId: user.loginId,
    roles: [...user.roles],
    organizationId: user.organizationId ?? DEV_ORGANIZATION_ID,
    authorizedBranchIds: [...user.authorizedBranchIds],
    branchId: user.branchId,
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

function countActiveSuperAdmins(excludeUserId?: string): number {
  return users.filter(
    (item) =>
      item.id !== excludeUserId &&
      item.isActive !== false &&
      item.roles.includes("SUPER_GROUP_ADMIN"),
  ).length;
}

function toAuthUser(user: StoredDevUser): AuthUser {
  return {
    id: user.id,
    name: user.fullName,
    email: user.email,
    roles: [...user.roles],
    organizationId: user.organizationId ?? DEV_ORGANIZATION_ID,
    authorizedBranchIds: [...user.authorizedBranchIds],
    branchId: user.branchId,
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

export type CreateDevUserResult =
  | { ok: true; user: DevUserPublic }
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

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
    branchId: input.branchId,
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

export function listDevUsers(): DevUserPublic[] {
  if (!isDevAuthEnabled()) return [];
  return users.map(toPublicUser);
}

export function getDevUserById(id: string): DevUserPublic | null {
  if (!isDevAuthEnabled()) return null;
  const found = users.find((item) => item.id === id);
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
  },
): CreateDevUserResult {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      message: "User management service is not connected yet.",
    };
  }

  const index = users.findIndex((item) => item.id === id);
  if (index === -1) {
    return { ok: false, message: "User not found." };
  }

  if (input.roles.length !== 1) {
    return {
      ok: false,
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
    countActiveSuperAdmins(id) === 0
  ) {
    return {
      ok: false,
      message: "Cannot remove Super / Group Admin from the last active administrator.",
      fieldErrors: {
        roles: "Keep at least one active Super / Group Admin account.",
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
    branchId: input.branchId,
  };

  return { ok: true, user: toPublicUser(users[index]) };
}

export function resetDevUserPassword(
  id: string,
  newPassword: string,
): { ok: true } | { ok: false; message: string } {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      message: "User management service is not connected yet.",
    };
  }

  const index = users.findIndex((item) => item.id === id);
  if (index === -1) {
    return { ok: false, message: "User not found." };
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
): CreateDevUserResult {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      message: "User management service is not connected yet.",
    };
  }

  const index = users.findIndex((item) => item.id === id);
  if (index === -1) {
    return { ok: false, message: "User not found." };
  }

  const current = users[index];
  if (
    !isActive &&
    current.roles.includes("SUPER_GROUP_ADMIN") &&
    current.isActive !== false &&
    countActiveSuperAdmins(id) === 0
  ) {
    return {
      ok: false,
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
