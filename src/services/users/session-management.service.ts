import { hasRole } from "@/lib/rbac";
import {
  isDevAuthEnabled,
  listDevSessions,
  revokeDevSessionById,
} from "@/services/dev/dev-auth.store";
import type { OrganizationServiceResult } from "@/types/organization/organization.types";
import type { AuthUser } from "@/types/rbac/rbac.types";
import type { DevSessionSummary } from "@/types/users/user-management.types";

/**
 * API-ready User Session Management service boundary.
 *
 * - Development (`NODE_ENV === "development"`): reads/revokes sessions from the
 *   in-memory dev auth store strictly scoped to `actor.organizationId`.
 * - Never exposes raw session tokens; uses opaque SHA-256-derived session IDs.
 * - Production: strictly fail-closed (`UNAVAILABLE`).
 */

function authorizeSessionAdmin(
  actor: AuthUser | null,
):
  | { ok: true; organizationId: string }
  | {
      ok: false;
      code: "UNAUTHENTICATED" | "FORBIDDEN" | "UNAVAILABLE";
      message: string;
    } {
  if (!isDevAuthEnabled()) {
    return {
      ok: false,
      code: "UNAVAILABLE",
      message: "Session management service is not connected yet.",
    };
  }

  if (!actor) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      message: "Authentication required.",
    };
  }

  if (!hasRole(actor, "SUPER_GROUP_ADMIN")) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Only Super / Group Admin accounts can manage user sessions.",
    };
  }

  const organizationId =
    typeof actor.organizationId === "string" ? actor.organizationId.trim() : "";
  if (!organizationId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Organization identity is missing. Access denied.",
    };
  }

  return { ok: true, organizationId };
}

export async function listOrganizationSessions(
  actor: AuthUser | null,
  currentToken?: string,
): Promise<OrganizationServiceResult<DevSessionSummary[]>> {
  const auth = authorizeSessionAdmin(actor);
  if (!auth.ok) return auth;
  return {
    ok: true,
    data: listDevSessions(auth.organizationId, currentToken),
  };
}

export async function revokeOrganizationSession(
  actor: AuthUser | null,
  sessionId: string,
  currentToken?: string,
): Promise<OrganizationServiceResult<{ sessionId: string }>> {
  const auth = authorizeSessionAdmin(actor);
  if (!auth.ok) return auth;

  const trimmedId = sessionId.trim();
  if (!trimmedId) {
    return {
      ok: false,
      code: "VALIDATION",
      message: "Provide a valid session identifier.",
    };
  }

  const result = revokeDevSessionById(
    trimmedId,
    auth.organizationId,
    currentToken,
  );
  if (!result.ok) return result;
  return { ok: true, data: { sessionId: trimmedId } };
}
