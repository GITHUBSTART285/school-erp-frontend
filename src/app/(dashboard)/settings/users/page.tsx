import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";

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
import { listManagedUsers } from "@/services/users/user-management.service";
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

  if (!canRegisterUsers(user)) {
    return (
      <div className="space-y-component py-4">
        <UnauthorizedState
          title="User management restricted"
          description="Only Super / Group Admin accounts can view and manage registered users."
          backHref={getPostLoginRoute(user)}
          backLabel="Go to your workspace"
        />
      </div>
    );
  }

  const [users, allBranches] = await Promise.all([
    listManagedUsers(),
    getAvailableBranches(),
  ]);
  const registerableBranches = getRegisterableBranches(user, allBranches);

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

      <UsersManager
        users={users}
        branches={registerableBranches}
        currentUserId={user.id}
        isDevMode={isDevAuthEnabled()}
      />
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
