import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { AlertTriangle } from "lucide-react";

import { Card } from "@/components/atoms/card";
import { Skeleton } from "@/components/atoms/skeleton";
import { UnauthorizedState } from "@/components/molecules/unauthorized-state";
import { StudentRegisters } from "@/components/organisms/students/student-registers";
import { getPostLoginRoute } from "@/lib/auth-redirect";
import { getCurrentUser } from "@/lib/auth-session";
import { canAccessRoute } from "@/lib/rbac";
import { DEMO_BRANCHES } from "@/schemas/students/student.schema";
import {
  getStudentRegisters,
  resolveStudentScope,
} from "@/services/students/students.queries";
import type { StudentRegisterRow } from "@/types/students/student-service.types";
import type { StudentBranch } from "@/types/students/student.types";

export const metadata: Metadata = {
  title: "Student Registers",
};

async function RegistersContent() {
  await connection();
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (!canAccessRoute(user, "/students/registers")) {
    return (
      <div className="space-y-component py-4">
        <UnauthorizedState
          title="Student registers restricted"
          description="You do not have permission to view student statutory registers."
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
              <p className="font-semibold">Student registers unavailable</p>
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
          title="Student registers restricted"
          description={scopeRes.message}
          backHref={getPostLoginRoute(user)}
          backLabel="Go to your workspace"
        />
      </div>
    );
  }

  const allowedBranches = scopeRes.data.allowedBranches;
  const allRes = await getStudentRegisters(undefined, scopeRes.data);
  if (!allRes.ok) {
    if (allRes.code === "UNAVAILABLE") {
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
              <p className="font-semibold">Student registers unavailable</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {allRes.message}
              </p>
            </div>
          </div>
        </Card>
      );
    }
    return (
      <div className="space-y-component py-4">
        <UnauthorizedState
          title="Student registers restricted"
          description={allRes.message}
          backHref={getPostLoginRoute(user)}
          backLabel="Go to your workspace"
        />
      </div>
    );
  }

  const branchResults = await Promise.all(
    allowedBranches.map((branch) => getStudentRegisters(branch, scopeRes.data)),
  );

  const registersByBranch = { all: allRes.data } as Record<
    "all" | StudentBranch,
    StudentRegisterRow[]
  >;
  DEMO_BRANCHES.forEach((branch) => {
    const idx = allowedBranches.indexOf(branch);
    const res = idx >= 0 ? branchResults[idx] : undefined;
    registersByBranch[branch] = res && res.ok ? res.data : [];
  });

  return <StudentRegisters registersByBranch={registersByBranch} />;
}

function RegistersSkeleton() {
  return (
    <div className="space-y-component" aria-busy="true">
      <span className="sr-only">Loading student registers...</span>
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-8 w-36" />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-9 w-32 rounded-lg" />
          <Skeleton className="h-9 w-32 rounded-lg" />
          <Skeleton className="h-9 w-28 rounded-lg" />
          <Skeleton className="h-9 w-40 rounded-lg" />
        </div>
      </div>
      <Card className="gap-0 overflow-hidden py-0">
        <div className="space-y-2.5 p-4">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full rounded-lg" />
          ))}
        </div>
      </Card>
    </div>
  );
}

export default function StudentRegistersPage() {
  return (
    <Suspense fallback={<RegistersSkeleton />}>
      <RegistersContent />
    </Suspense>
  );
}
