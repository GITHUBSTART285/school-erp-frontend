import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AlertTriangle, KeyRound } from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/atoms/breadcrumb";
import { Card } from "@/components/atoms/card";
import { Skeleton } from "@/components/atoms/skeleton";
import { SettingsSubnav } from "@/components/molecules/settings-subnav";
import { UnauthorizedState } from "@/components/molecules/unauthorized-state";
import { SessionsManager } from "@/components/organisms/users/sessions-manager";
import { getPostLoginRoute } from "@/lib/auth-redirect";
import { getCurrentUser } from "@/lib/auth-session";
import { hasRole } from "@/lib/rbac";
import { getDevSessionToken } from "@/services/dev/dev-auth.service";
import { isDevAuthEnabled } from "@/services/dev/dev-auth.store";
import { listOrganizationSessions } from "@/services/users/session-management.service";

export const metadata: Metadata = {
  title: "Active Sessions",
};

async function SessionsContent() {
  await connection();
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (!hasRole(user, "SUPER_GROUP_ADMIN") || !user.organizationId?.trim()) {
    return (
      <div className="space-y-component py-4">
        <UnauthorizedState
          title="Session management restricted"
          description={
            !hasRole(user, "SUPER_GROUP_ADMIN")
              ? "Only Super / Group Admin accounts can manage active user sessions."
              : "Your account is missing an authorized organization identity."
          }
          backHref={getPostLoginRoute(user)}
          backLabel="Go to your workspace"
        />
      </div>
    );
  }

  const currentToken = await getDevSessionToken();
  const sessionsRes = await listOrganizationSessions(user, currentToken);

  return (
    <div className="space-y-component">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link href="/dashboard" />}>
              Dashboard
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link href="/settings" />}>
              Settings
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>Sessions</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            Active User Sessions
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Monitor and revoke active login sessions belonging to your organization.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="gap-1.5 font-medium">
            <KeyRound className="size-3.5" aria-hidden="true" />
            8-hour session TTL
          </Badge>
          {isDevAuthEnabled() ? (
            <Badge
              variant="outline"
              className="text-[11px] font-medium text-muted-foreground"
            >
              Development data (in-memory)
            </Badge>
          ) : null}
        </div>
      </div>

      <SettingsSubnav />

      {!sessionsRes.ok ? (
        <Card className="p-6">
          <div
            role="alert"
            className="flex items-start gap-3 rounded-lg border border-warning/30 bg-warning/10 p-4 text-sm text-foreground"
          >
            <AlertTriangle
              className="mt-0.5 size-5 shrink-0 text-warning"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="font-semibold">Session management unavailable</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {sessionsRes.message}
              </p>
            </div>
          </div>
        </Card>
      ) : (
        <SessionsManager sessions={sessionsRes.data} />
      )}
    </div>
  );
}

function SessionsSkeleton() {
  return (
    <Card className="gap-0 overflow-hidden py-0" aria-busy="true">
      <span className="sr-only">Loading active sessions...</span>
      <div className="border-b px-4 py-3">
        <Skeleton className="h-5 w-40" />
      </div>
      <div className="space-y-2.5 p-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-10 w-full rounded-lg" />
        ))}
      </div>
    </Card>
  );
}

export default function SessionsPage() {
  return (
    <Suspense fallback={<SessionsSkeleton />}>
      <SessionsContent />
    </Suspense>
  );
}
