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
import { RegisterUserForm } from "@/components/organisms/users/register-user-form";
import { getPostLoginRoute } from "@/lib/auth-redirect";
import { getCurrentUser } from "@/lib/auth-session";
import { canRegisterUsers, getRegisterableBranches } from "@/lib/rbac";
import {
  listAssignableRegions,
  listLinkableStudents,
} from "@/services/users/user-management.service";
import { getAvailableBranches } from "@/services/users/user-registration.service";

export const metadata: Metadata = {
  title: "Register User",
};

async function RegisterUserContent() {
  await connection();
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (!canRegisterUsers(user) || !user.organizationId?.trim()) {
    return (
      <div className="space-y-component py-4">
        <UnauthorizedState
          title="Registration access restricted"
          description={
            !canRegisterUsers(user)
              ? "Only Super / Group Admin accounts can register users and assign roles."
              : "Your account is missing an authorized organization identity."
          }
          backHref={getPostLoginRoute(user)}
          backLabel="Go to your workspace"
        />
      </div>
    );
  }

  const branches = await getAvailableBranches();
  const registerableBranches = getRegisterableBranches(user, branches);
  const [linkableRes, regionsRes] = await Promise.all([
    listLinkableStudents(user, branches),
    listAssignableRegions(user),
  ]);
  const linkableStudents = linkableRes.ok ? linkableRes.data : [];
  const assignableRegions = regionsRes.ok ? regionsRes.data : [];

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
            <BreadcrumbLink render={<Link href="/settings/users" />}>
              Users
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>Register User</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          Register User
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Create a new ERP account with authorized roles and branch scope.
        </p>
      </div>

      <SettingsSubnav />

      <RegisterUserForm
        currentUser={user}
        registerableBranches={registerableBranches}
        linkableStudents={linkableStudents}
        assignableRegions={assignableRegions}
      />
    </div>
  );
}

function RegisterUserSkeleton() {
  return (
    <Card className="gap-0 overflow-hidden py-0" aria-busy="true">
      <span className="sr-only">Loading registration form...</span>
      <div className="border-b p-5 sm:p-6">
        <Skeleton className="h-5 w-48" />
      </div>
      <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-9 w-full rounded-lg" />
        ))}
      </div>
    </Card>
  );
}

export default function RegisterUserPage() {
  return (
    <Suspense fallback={<RegisterUserSkeleton />}>
      <RegisterUserContent />
    </Suspense>
  );
}
