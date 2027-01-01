import type { ActionResult } from "@/types/action-result";
import type { AuthUser } from "@/types/rbac/rbac.types";

/**
 * Shared authentication contracts for manual Spring Boot integration.
 * Keep Login/Forgot/Reset UI components decoupled from HTTP/Axios details.
 */

export type AuthLoginRequest = {
  identifier: string;
  password: string;
};

export type AuthForgotPasswordRequest = {
  email: string;
};

export type AuthResetPasswordRequest = {
  token: string;
  password: string;
  confirmPassword: string;
};

export type AuthLoginResult =
  | { ok: true; user: AuthUser }
  | { ok: false; message: string };

export type AuthMessageResult =
  | { ok: true; message: string }
  | { ok: false; message: string };

export type AuthFormActionResult =
  | { ok: true; message: string }
  | Extract<ActionResult, { ok: false }>;

/**
 * Expected payload shape returned by the future backend session check endpoint.
 */
export type AuthSessionSnapshot = {
  user: AuthUser | null;
  expiresAt?: string | null;
};
