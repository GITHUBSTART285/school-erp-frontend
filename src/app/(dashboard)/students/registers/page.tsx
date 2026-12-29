import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { Card } from "@/components/atoms/card";
import { Skeleton } from "@/components/atoms/skeleton";
import { UnauthorizedState } from "@/components/molecules/unauthorized-state";
import { StudentRegisters } from "@/components/organisms/students/student-registers";
import { getPostLoginRoute } from "@/lib/auth-redirect";
import { getCurrentUser } from "@/lib/auth-session";
import { canAccessRoute, hasRole } from "@/lib/rbac";
import { DEMO_BRANCHES } from "@/schemas/students/student.schema";
import { getStudentRegisters } from "@/services/students/students.queries";
import type { StudentRegisterRow } from "@/services/students/students.service";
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

  const isGlobalOrRegional =
    hasRole(user, "SUPER_GROUP_ADMIN") || hasRole(user, "CITY_REGIONAL_HEAD");
  const scopedBranch =
    !isGlobalOrRegional &&
    user.branchId &&
    DEMO_BRANCHES.includes(user.branchId as StudentBranch)
      ? (user.branchId as StudentBranch)
      : undefined;

  if (scopedBranch) {
    const scopedRows = await getStudentRegisters(scopedBranch);
    const registersByBranch = { all: scopedRows } as Record<
      "all" | StudentBranch,
      StudentRegisterRow[]
    >;
    DEMO_BRANCHES.forEach((branch) => {
      registersByBranch[branch] = branch === scopedBranch ? scopedRows : [];
    });
    return <StudentRegisters registersByBranch={registersByBranch} />;
  }

  const [all, ...branchRows] = await Promise.all([
    getStudentRegisters(),
    ...DEMO_BRANCHES.map((branch) => getStudentRegisters(branch)),
  ]);

  const registersByBranch = { all } as Record<
    "all" | StudentBranch,
    StudentRegisterRow[]
  >;
  DEMO_BRANCHES.forEach((branch, index) => {
    registersByBranch[branch] = branchRows[index];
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
