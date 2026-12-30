import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AlertTriangle } from "lucide-react";

import { Card } from "@/components/atoms/card";
import { Skeleton } from "@/components/atoms/skeleton";
import { UnauthorizedState } from "@/components/molecules/unauthorized-state";
import { ArchivedStudents } from "@/components/organisms/students/archived-students";
import { PERMISSIONS } from "@/constants/rbac";
import { getPostLoginRoute } from "@/lib/auth-redirect";
import { getCurrentUser } from "@/lib/auth-session";
import { hasAnyPermission } from "@/lib/rbac";
import {
  getArchivedStudents,
  resolveStudentScope,
} from "@/services/students/students.queries";

export const metadata: Metadata = {
  title: "Archived Students",
};

const STUDENTS_MANAGE_PERMISSIONS = [
  PERMISSIONS.STUDENTS_FULL_ACCESS,
  PERMISSIONS.STUDENTS_MANAGE,
] as const;

async function ArchivedStudentsContent() {
  await connection();
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (!hasAnyPermission(user, STUDENTS_MANAGE_PERMISSIONS)) {
    return (
      <div className="space-y-component py-4">
        <UnauthorizedState
          title="Archived students restricted"
          description="You do not have permission to view or restore archived students."
          backHref={getPostLoginRoute(user)}
          backLabel="Go to your workspace"
        />
      </div>
    );
  }

  const scopeRes = resolveStudentScope(user);
  if (!scopeRes.ok) {
    if (scopeRes.code === "UNAVAILABLE") {
      return (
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
              <p className="font-semibold">Archived students unavailable</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {scopeRes.message}
              </p>
            </div>
          </div>
        </Card>
      );
    }
    return (
      <div className="space-y-component py-4">
        <UnauthorizedState
          title="Archived students restricted"
          description={scopeRes.message}
          backHref={getPostLoginRoute(user)}
          backLabel="Go to your workspace"
        />
      </div>
    );
  }

  const archivedRes = await getArchivedStudents(scopeRes.data);
  if (!archivedRes.ok) {
    if (archivedRes.code === "UNAVAILABLE") {
      return (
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
              <p className="font-semibold">Archived students unavailable</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {archivedRes.message}
              </p>
            </div>
          </div>
        </Card>
      );
    }
    return (
      <div className="space-y-component py-4">
        <UnauthorizedState
          title="Archived students restricted"
          description={archivedRes.message}
          backHref="/students"
          backLabel="Back to Students"
        />
      </div>
    );
  }

  return <ArchivedStudents students={archivedRes.data} />;
}

function ArchivedStudentsSkeleton() {
  return (
    <div className="space-y-component" aria-busy="true">
      <span className="sr-only">Loading archived students...</span>
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-8 w-36" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <Card className="gap-0 overflow-hidden py-0">
        <div className="space-y-2.5 p-4">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full rounded-lg" />
          ))}
        </div>
      </Card>
    </div>
  );
}

export default function ArchivedStudentsPage() {
  return (
    <Suspense fallback={<ArchivedStudentsSkeleton />}>
      <ArchivedStudentsContent />
    </Suspense>
  );
}
