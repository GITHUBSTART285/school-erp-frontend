import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { UnauthorizedState } from "@/components/molecules/unauthorized-state";
import { getPostLoginRoute } from "@/lib/auth-redirect";
import { getCurrentUser } from "@/lib/auth-session";
import { canAccessRoute } from "@/lib/rbac";

type ProtectedPageProps = {
  route: string;
  title?: string;
  description?: string;
  children: ReactNode;
};

/**
 * Server Component guard enforcing authentication and fail-closed RBAC route access.
 * Must be rendered inside a `<Suspense>` boundary under Next.js `cacheComponents: true`.
 */
export async function ProtectedPage({
  route,
  title = "Access denied",
  description = "You do not have permission to access this module.",
  children,
}: ProtectedPageProps) {
  await connection();
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (!canAccessRoute(user, route)) {
    return (
      <div className="space-y-component py-4">
        <UnauthorizedState
          title={title}
          description={description}
          backHref={getPostLoginRoute(user)}
          backLabel="Go to your workspace"
        />
      </div>
    );
  }

  return <>{children}</>;
}
