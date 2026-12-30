import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AlertTriangle, ShieldCheck } from "lucide-react";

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
import { SchoolConfigManager } from "@/components/organisms/settings/school-config-manager";
import { getPostLoginRoute } from "@/lib/auth-redirect";
import { getCurrentUser } from "@/lib/auth-session";
import { hasRole } from "@/lib/rbac";
import { isDevAuthEnabled } from "@/services/dev/dev-auth.store";
import { listOrganizationBranches } from "@/services/organization/organization.service";
import { getSchoolConfig } from "@/services/settings/school-config.service";

export const metadata: Metadata = {
  title: "School Settings & Policies",
};

async function SchoolConfigContent() {
  await connection();
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (!hasRole(user, "SUPER_GROUP_ADMIN") || !user.organizationId?.trim()) {
    return (
      <div className="space-y-component py-4">
        <UnauthorizedState
          title="School configuration restricted"
          description={
            !hasRole(user, "SUPER_GROUP_ADMIN")
              ? "Only Super / Group Admin accounts can manage central settings, academic years, and policies."
              : "Your account is missing an authorized organization identity."
          }
          backHref={getPostLoginRoute(user)}
          backLabel="Go to your workspace"
        />
      </div>
    );
  }

  const [configRes, branchesRes] = await Promise.all([
    getSchoolConfig(user),
    listOrganizationBranches(user),
  ]);

  const unavailableMessage = !configRes.ok
    ? configRes.message
    : !branchesRes.ok
      ? branchesRes.message
      : null;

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
            <BreadcrumbPage>School Config &amp; Policies</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            School Settings &amp; Policies
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage central school defaults, academic years, governance policies, and allowed branch overrides.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="gap-1.5 font-medium">
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            Central Governance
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

      {unavailableMessage || !configRes.ok ? (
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
              <p className="font-semibold">
                School configuration service unavailable
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {unavailableMessage ?? "Unable to load school configuration."}
              </p>
            </div>
          </div>
        </Card>
      ) : (
        <SchoolConfigManager
          snapshot={configRes.data}
          branches={branchesRes.ok ? branchesRes.data : []}
        />
      )}
    </div>
  );
}

function SchoolConfigSkeleton() {
  return (
    <div className="space-y-component" aria-busy="true">
      <span className="sr-only">Loading school configuration...</span>
      <Skeleton className="h-10 w-80 max-w-full rounded-lg" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}

export default function SchoolConfigPage() {
  return (
    <Suspense fallback={<SchoolConfigSkeleton />}>
      <SchoolConfigContent />
    </Suspense>
  );
}
