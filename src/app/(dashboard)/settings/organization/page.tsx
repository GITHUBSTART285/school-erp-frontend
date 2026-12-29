import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AlertTriangle, Building2 } from "lucide-react";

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
import { OrganizationProfileManager } from "@/components/organisms/organization/organization-profile-manager";
import { getPostLoginRoute } from "@/lib/auth-redirect";
import { getCurrentUser } from "@/lib/auth-session";
import { hasRole } from "@/lib/rbac";
import { isDevAuthEnabled } from "@/services/dev/dev-auth.store";
import {
  getMyOrganization,
  listOrganizationBranches,
} from "@/services/organization/organization.service";

export const metadata: Metadata = {
  title: "Organization Profile",
};

async function OrganizationContent() {
  await connection();
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (!hasRole(user, "SUPER_GROUP_ADMIN") || !user.organizationId?.trim()) {
    return (
      <div className="space-y-component py-4">
        <UnauthorizedState
          title="Organization profile restricted"
          description={
            !hasRole(user, "SUPER_GROUP_ADMIN")
              ? "Only Super / Group Admin accounts can manage the organization profile."
              : "Your account is missing an authorized organization identity."
          }
          backHref={getPostLoginRoute(user)}
          backLabel="Go to your workspace"
        />
      </div>
    );
  }

  const [orgRes, branchesRes] = await Promise.all([
    getMyOrganization(user),
    listOrganizationBranches(user),
  ]);

  const unavailableMessage = !orgRes.ok ? orgRes.message : null;
  const branchSummary = branchesRes.ok
    ? {
        total: branchesRes.data.length,
        active: branchesRes.data.filter((b) => b.isActive).length,
        inactive: branchesRes.data.filter((b) => !b.isActive).length,
      }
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
            <BreadcrumbPage>Organization</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            Organization Profile
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            View and update your school organization&apos;s identity, address, and official contact details.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {orgRes.ok ? (
            <Badge variant="secondary" className="gap-1.5 font-medium">
              <Building2 className="size-3.5" aria-hidden="true" />
              {orgRes.data.code}
            </Badge>
          ) : null}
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

      {unavailableMessage || !orgRes.ok ? (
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
                {orgRes.ok === false && orgRes.code === "NOT_FOUND"
                  ? "Organization not found"
                  : "Organization service unavailable"}
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {unavailableMessage ??
                  "Unable to load organization profile right now."}
              </p>
            </div>
          </div>
        </Card>
      ) : (
        <OrganizationProfileManager
          organization={orgRes.data}
          branchSummary={branchSummary}
          isDevMode={isDevAuthEnabled()}
        />
      )}
    </div>
  );
}

function OrganizationSkeleton() {
  return (
    <div className="space-y-component" aria-busy="true">
      <span className="sr-only">Loading organization profile...</span>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Card key={index} className="h-full flex-row items-center gap-3.5 p-4">
            <Skeleton className="size-10 shrink-0 rounded-lg" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-6 w-12" />
              <Skeleton className="h-3 w-24" />
            </div>
          </Card>
        ))}
      </div>
      <Card className="gap-0 overflow-hidden py-0">
        <div className="border-b px-4 py-3">
          <Skeleton className="h-5 w-48" />
        </div>
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="space-y-1.5">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-5 w-44" />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export default function OrganizationPage() {
  return (
    <Suspense fallback={<OrganizationSkeleton />}>
      <OrganizationContent />
    </Suspense>
  );
}
