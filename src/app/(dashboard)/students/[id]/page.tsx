import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";

import { Card, CardContent, CardHeader } from "@/components/atoms/card";
import { Separator } from "@/components/atoms/separator";
import { Skeleton } from "@/components/atoms/skeleton";
import { UnauthorizedState } from "@/components/molecules/unauthorized-state";
import { StudentProfile } from "@/components/organisms/students/student-profile";
import { PERMISSIONS } from "@/constants/rbac";
import { getPostLoginRoute } from "@/lib/auth-redirect";
import { getCurrentUser } from "@/lib/auth-session";
import { canAccessRoute, hasPermission, hasRole } from "@/lib/rbac";
import { DEMO_BRANCHES } from "@/schemas/students/student.schema";
import { getStudentById } from "@/services/students/students.queries";
import type { StudentBranch } from "@/types/students/student.types";

export const metadata: Metadata = {
  title: "Student Profile",
};

type Params = Promise<{ id: string }>;

async function StudentProfileContent({ params }: { params: Params }) {
  await connection();
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { id } = await params;
  const hasStaffAccess = canAccessRoute(user, "/students");
  const isOwnStudentRecord =
    hasPermission(user, PERMISSIONS.STUDENTS_OWN_RECORD) &&
    user.studentId === id;
  const isLinkedChildRecord =
    hasPermission(user, PERMISSIONS.STUDENTS_LINKED_CHILD) &&
    Boolean(user.linkedStudentIds?.includes(id));

  if (!hasStaffAccess && !isOwnStudentRecord && !isLinkedChildRecord) {
    return (
      <div className="space-y-component py-4">
        <UnauthorizedState
          title="Student record restricted"
          description="You do not have permission to view this student profile."
          backHref={getPostLoginRoute(user)}
          backLabel="Go to your workspace"
        />
      </div>
    );
  }

  const student = await getStudentById(id);

  if (!student) {
    notFound();
  }

  if (
    hasStaffAccess &&
    !hasRole(user, "SUPER_GROUP_ADMIN") &&
    !hasRole(user, "CITY_REGIONAL_HEAD") &&
    user.branchId &&
    DEMO_BRANCHES.includes(user.branchId as StudentBranch)
  ) {
    const studentBranch =
      student.branch && DEMO_BRANCHES.includes(student.branch)
        ? student.branch
        : DEMO_BRANCHES[0];
    if (studentBranch !== user.branchId) {
      return (
        <div className="space-y-component py-4">
          <UnauthorizedState
            title="Branch access restricted"
            description="You can only view student profiles belonging to your assigned branch."
            backHref="/students"
            backLabel="Back to Students"
          />
        </div>
      );
    }
  }

  return <StudentProfile student={student} />;
}

function ProfileSkeleton() {
  return (
    <div className="space-y-component" aria-busy="true">
      <span className="sr-only">Loading student profile...</span>
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-8 w-36" />
      </div>
      <Card className="gap-0 py-0">
        <CardHeader className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-center gap-4">
            <Skeleton className="size-14 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-8 w-28" />
            <Skeleton className="h-8 w-32" />
          </div>
        </CardHeader>
        <Separator />
        <CardContent className="p-5 sm:p-6">
          <Skeleton className="mb-4 h-4 w-28" />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 9 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-4 w-36" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function StudentProfilePage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <StudentProfileContent params={params} />
    </Suspense>
  );
}
