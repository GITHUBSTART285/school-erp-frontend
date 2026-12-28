import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

import { DEMO_BRANCHES } from "@/schemas/students/student.schema";
import type { AuthUser, BranchRef, RoleId } from "@/types/rbac/rbac.types";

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
  authorizedBranchIds: string[];
  branchId: string | null;
  createdAt: string;
};

type StoredDevSession = {
  token: string;
  userId: string;
  createdAt: string;
};

export type DevUserPublic = {
  id: string;
  fullName: string;
  email: string;
  mobileNumber: string;
  loginId: string;
  roles: RoleId[];
  authorizedBranchIds: string[];
  branchId: string | null;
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
    authorizedBranchIds: [...user.authorizedBranchIds],
    branchId: user.branchId,
    createdAt: user.createdAt,
  };
}

function toAuthUser(user: StoredDevUser): AuthUser {
  return {
    id: user.id,
    name: user.fullName,
    email: user.email,
    roles: [...user.roles],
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

export function hasDevSuperAdmin(): boolean {
  if (!isDevAuthEnabled()) return false;
  return users.some((user) => user.roles.includes("SUPER_GROUP_ADMIN"));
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

  const salt = randomBytes(16).toString("hex");
  const branchIds = getDevBranches().map((branch) => branch.id);
  const record: StoredDevUser = {
    id: randomBytes(16).toString("hex"),
    fullName: input.fullName.trim(),
    email: input.email.trim().toLowerCase(),
    mobileNumber: input.mobileNumber.trim(),
    loginId: input.loginId.trim(),
    passwordSalt: salt,
    passwordHash: hashPassword(input.password, salt),
    roles: ["SUPER_GROUP_ADMIN"],
    authorizedBranchIds: branchIds,
    branchId: branchIds[0] ?? null,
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
    authorizedBranchIds: isSuperAdmin ? [input.branchId] : [],
    branchId: input.branchId,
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
  if (!found) return null;
  if (!verifyPassword(password, found.passwordSalt, found.passwordHash)) {
    return null;
  }
  return toAuthUser(found);
}

export function createDevSession(userId: string): string | null {
  if (!isDevAuthEnabled()) return null;
  const token = randomBytes(32).toString("hex");
  sessions[token] = {
    token,
    userId,
    createdAt: new Date().toISOString(),
  };
  return token;
}

export function getDevUserBySessionToken(
  token: string | undefined,
): AuthUser | null {
  if (!isDevAuthEnabled() || !token) return null;
  const session = sessions[token];
  if (!session) return null;
  const user = users.find((item) => item.id === session.userId);
  return user ? toAuthUser(user) : null;
}

export function deleteDevSession(token: string | undefined): void {
  if (!isDevAuthEnabled() || !token) return;
  delete sessions[token];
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
