import axios from "axios";

import { apiClient } from "@/services/api/client/apiClient";
import { getApiErrorMessage } from "@/services/api/client/apiError";
import { AUTH_ENDPOINTS } from "@/services/api/endpoints/auth";
import type {
  ForgotPasswordValues,
  LoginValues,
  ResetPasswordValues,
} from "@/schemas/auth/auth.schema";
import type { ApiResponse } from "@/types/api";
import type { AuthUser } from "@/types/rbac/rbac.types";

const BACKEND_NOT_CONNECTED_MESSAGE =
  "Authentication service is not connected yet. Please try again once the backend is available.";

export type LoginResult =
  | { ok: true; user: AuthUser }
  | { ok: false; message: string };

export type AuthMessageResult =
  | { ok: true; message: string }
  | { ok: false; message: string };

function isBackendConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_API_URL?.trim());
}

function toAuthErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error) && !error.response) {
    return BACKEND_NOT_CONNECTED_MESSAGE;
  }
  return getApiErrorMessage(error);
}

/**
 * Spring Boot auth integration boundary.
 * Never simulates successful authentication or returns mock users.
 */
export const authService = {
  async login(values: LoginValues): Promise<LoginResult> {
    if (!isBackendConfigured()) {
      return { ok: false, message: BACKEND_NOT_CONNECTED_MESSAGE };
    }

    try {
      const response = await apiClient.post<ApiResponse<AuthUser>>(
        AUTH_ENDPOINTS.LOGIN,
        {
          identifier: values.identifier,
          password: values.password,
        },
      );
      if (!response?.success || !response.data) {
        return {
          ok: false,
          message: response?.message || "Sign in failed. Please try again.",
        };
      }
      return { ok: true, user: response.data };
    } catch (error) {
      return { ok: false, message: toAuthErrorMessage(error) };
    }
  },

  async forgotPassword(
    values: ForgotPasswordValues,
  ): Promise<AuthMessageResult> {
    if (!isBackendConfigured()) {
      return { ok: false, message: BACKEND_NOT_CONNECTED_MESSAGE };
    }

    try {
      const response = await apiClient.post<ApiResponse<null>>(
        AUTH_ENDPOINTS.FORGOT_PASSWORD,
        { email: values.email },
      );
      if (!response?.success) {
        return {
          ok: false,
          message:
            response?.message || "Could not request password reset. Please try again.",
        };
      }
      return {
        ok: true,
        message:
          response.message ||
          "If an account exists for that email, a reset link has been sent.",
      };
    } catch (error) {
      return { ok: false, message: toAuthErrorMessage(error) };
    }
  },

  async resetPassword(
    token: string,
    values: ResetPasswordValues,
  ): Promise<AuthMessageResult> {
    if (!token.trim()) {
      return {
        ok: false,
        message: "Password reset token is missing or invalid.",
      };
    }
    if (!isBackendConfigured()) {
      return { ok: false, message: BACKEND_NOT_CONNECTED_MESSAGE };
    }

    try {
      const response = await apiClient.post<ApiResponse<null>>(
        AUTH_ENDPOINTS.RESET_PASSWORD,
        {
          token,
          password: values.password,
          confirmPassword: values.confirmPassword,
        },
      );
      if (!response?.success) {
        return {
          ok: false,
          message:
            response?.message || "Could not reset password. Please try again.",
        };
      }
      return {
        ok: true,
        message: response.message || "Your password has been reset successfully.",
      };
    } catch (error) {
      return { ok: false, message: toAuthErrorMessage(error) };
    }
  },

  async logout(): Promise<void> {
    if (!isBackendConfigured()) return;
    await apiClient.post<ApiResponse<null>>(AUTH_ENDPOINTS.LOGOUT);
  },

  async getMe(): Promise<AuthUser | null> {
    if (!isBackendConfigured()) return null;
    try {
      const response = await apiClient.get<ApiResponse<AuthUser>>(
        AUTH_ENDPOINTS.ME,
      );
      return response?.success ? response.data : null;
    } catch {
      return null;
    }
  },
};
