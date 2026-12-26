import { Suspense } from "react";
import type { Metadata } from "next";

import { Card } from "@/components/atoms/card";
import { Skeleton } from "@/components/atoms/skeleton";
import { StudentRegisters } from "@/features/students/components/student-registers";
import { DEMO_BRANCHES } from "@/features/students/schemas/student.schema";
import { getStudentRegisters } from "@/features/students/services/students.queries";
import type { StudentRegisterRow } from "@/features/students/services/students.service";
import type { StudentBranch } from "@/features/students/types/student.types";

export const metadata: Metadata = {
  title: "Student Registers",
};

async function RegistersContent() {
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
