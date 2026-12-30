"use server";

import { revalidatePath } from "next/cache";

import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
} from "@/schemas/auth/auth.schema";
import { initialSetupSchema } from "@/schemas/auth/initial-setup.schema";
import {
  createDevSuperAdmin,
  isDevAuthEnabled,
  verifyDevCredentials,
} from "@/services/dev/dev-auth.store";
import { endDevSession, startDevSession } from "@/services/dev/dev-auth.service";
import type { ActionResult } from "@/types/action-result";
import type {
  AuthFormActionResult,
  AuthLoginResult,
} from "@/types/auth/auth.types";

export type DevLoginActionResult = AuthLoginResult;

const PASSWORD_RESET_BACKEND_PENDING_MESSAGE =
  "Password reset service is not connected yet. Connect your Spring Boot endpoint to send reset links or update passwords.";

export async function initialSetupAction(
  raw: unknown,
): Promise<ActionResult & { loginId?: string }> {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      message:
        "Initial setup service is not connected yet. No Super Admin account was created.",
    };
  }

  const parsed = initialSetupSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.map(String).join(".");
      if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return {
      ok: false,
      message: "Please fix the highlighted fields.",
      fieldErrors,
    };
  }

  const result = createDevSuperAdmin({
    fullName: parsed.data.fullName,
    email: parsed.data.email,
    mobileNumber: parsed.data.mobileNumber,
    loginId: parsed.data.loginId,
    password: parsed.data.password,
  });

  if (!result.ok) {
    return {
      ok: false,
      message: result.message,
      fieldErrors: result.fieldErrors,
    };
  }

  revalidatePath("/initial-setup");
  return { ok: true, loginId: result.user.loginId };
}

export async function loginAction(raw: unknown): Promise<DevLoginActionResult> {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      message:
        "Authentication service is not connected yet. Please try again once the backend is available.",
    };
  }

  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      message:
        parsed.error.issues[0]?.message ?? "Enter valid login credentials.",
    };
  }

  const user = verifyDevCredentials(
    parsed.data.identifier,
    parsed.data.password,
  );
  if (!user) {
    return {
      ok: false,
      message: "Invalid Email / Login ID or password.",
    };
  }

  await startDevSession(user.id);
  revalidatePath("/", "layout");
  return { ok: true, user };
}

export async function logoutAction(): Promise<{ ok: true }> {
  if (isDevAuthEnabled()) {
    await endDevSession();
    revalidatePath("/", "layout");
  }
  return { ok: true };
}

/**
 * Server action boundary for Forgot Password.
 * Intentionally does NOT call Axios or simulate email delivery until
 * Spring Boot password-reset APIs are integrated manually.
 */
export async function forgotPasswordAction(
  raw: unknown,
): Promise<AuthFormActionResult> {
  const parsed = forgotPasswordSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.map(String).join(".");
      if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Enter a valid email address.",
      fieldErrors,
    };
  }

  return {
    ok: false,
    message: PASSWORD_RESET_BACKEND_PENDING_MESSAGE,
  };
}

/**
 * Server action boundary for Reset Password.
 * Intentionally does NOT call Axios or simulate token verification until
 * Spring Boot password-reset APIs are integrated manually.
 */
export async function resetPasswordAction(
  token: string,
  raw: unknown,
): Promise<AuthFormActionResult> {
  if (!token.trim()) {
    return {
      ok: false,
      message: "Password reset token is missing or invalid.",
    };
  }

  const parsed = resetPasswordSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.map(String).join(".");
      if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Please check the password fields.",
      fieldErrors,
    };
  }

  return {
    ok: false,
    message: PASSWORD_RESET_BACKEND_PENDING_MESSAGE,
  };
}
