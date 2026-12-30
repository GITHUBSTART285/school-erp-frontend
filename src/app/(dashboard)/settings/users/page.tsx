import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AlertTriangle } from "lucide-react";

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
import { UsersManager } from "@/components/organisms/users/users-manager";
import { getPostLoginRoute } from "@/lib/auth-redirect";
import { getCurrentUser } from "@/lib/auth-session";
import { canRegisterUsers, getRegisterableBranches } from "@/lib/rbac";
import { isDevAuthEnabled } from "@/services/dev/dev-auth.store";
import {
  listAssignableRegions,
  listLinkableStudents,
  listManagedUsers,
} from "@/services/users/user-management.service";
import { getAvailableBranches } from "@/services/users/user-registration.service";

export const metadata: Metadata = {
  title: "Manage Users",
};

async function UsersContent() {
  await connection();
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (!canRegisterUsers(user) || !user.organizationId?.trim()) {
    return (
      <div className="space-y-component py-4">
        <UnauthorizedState
          title="User management restricted"
          description={
            !canRegisterUsers(user)
              ? "Only Super / Group Admin accounts can view and manage registered users."
              : "Your account is missing an authorized organization identity."
          }
          backHref={getPostLoginRoute(user)}
          backLabel="Go to your workspace"
        />
      </div>
    );
  }

  const [usersRes, allBranches] = await Promise.all([
    listManagedUsers(user, { page: 1, pageSize: 1000 }),
    getAvailableBranches(),
  ]);
  const registerableBranches = getRegisterableBranches(user, allBranches);
  const [linkableRes, regionsRes] = usersRes.ok
    ? await Promise.all([
        listLinkableStudents(user, allBranches),
        listAssignableRegions(user),
      ])
    : [null, null];
  const linkableStudents = linkableRes?.ok ? linkableRes.data : [];
  const assignableRegions = regionsRes?.ok ? regionsRes.data : [];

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
            <BreadcrumbPage>Users</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          Manage Users
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Review registered accounts, edit profiles, reset passwords, manage roles, and control access status.
        </p>
      </div>

      <SettingsSubnav />

      {!usersRes.ok ? (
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
                {usersRes.code === "UNAVAILABLE"
                  ? "User management service unavailable"
                  : "Unable to load users"}
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {usersRes.message}
              </p>
            </div>
          </div>
        </Card>
      ) : (
        <UsersManager
          users={usersRes.data.items}
          branches={registerableBranches}
          linkableStudents={linkableStudents}
          assignableRegions={assignableRegions}
          currentUserId={user.id}
          isDevMode={isDevAuthEnabled()}
        />
      )}
    </div>
  );
}

function UsersSkeleton() {
  return (
    <Card className="gap-0 overflow-hidden py-0" aria-busy="true">
      <span className="sr-only">Loading users...</span>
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

export default function ManageUsersPage() {
  return (
    <Suspense fallback={<UsersSkeleton />}>
      <UsersContent />
    </Suspense>
  );
}
