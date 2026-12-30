import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AlertTriangle } from "lucide-react";
import { Card } from "@/components/atoms/card";
import { Skeleton } from "@/components/atoms/skeleton";
import { UnauthorizedState } from "@/components/molecules/unauthorized-state";
import { StudentsManager } from "@/components/organisms/students/students-manager";
import { getPostLoginRoute } from "@/lib/auth-redirect";
import { getCurrentUser } from "@/lib/auth-session";
import { canAccessRoute } from "@/lib/rbac";
import { DEMO_BRANCHES } from "@/schemas/students/student.schema";
import {
  getStudents,
  resolveStudentScope,
} from "@/services/students/students.queries";
import type { StudentBranch } from "@/types/students/student.types";

export const metadata: Metadata = {
  title: "Students",
};

type SearchParams = Promise<{ q?: string; class?: string; branch?: string; page?: string }>;

const PAGE_SIZE = 10;

async function StudentsContent({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (!canAccessRoute(user, "/students")) {
    return (
      <div className="space-y-component py-4">
        <UnauthorizedState
          title="Students access restricted"
          description="You do not have permission to view the students directory."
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
              <p className="font-semibold">Student service unavailable</p>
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
          title="Students access restricted"
          description={scopeRes.message}
          backHref={getPostLoginRoute(user)}
          backLabel="Go to your workspace"
        />
      </div>
    );
  }

  const sp = await searchParams;
  const rawPage = sp.page ?? "";
  const page = /^\d+$/.test(rawPage) ? Math.max(1, Number(rawPage)) : 1;
  const requestedBranch =
    sp.branch && DEMO_BRANCHES.includes(sp.branch as StudentBranch)
      ? (sp.branch as StudentBranch)
      : undefined;

  if (
    requestedBranch &&
    !scopeRes.data.allowedBranches.includes(requestedBranch)
  ) {
    return (
      <div className="space-y-component py-4">
        <UnauthorizedState
          title="Branch access restricted"
          description="You can only view students belonging to your authorized branches."
          backHref="/students"
          backLabel="View your authorized students"
        />
      </div>
    );
  }

  const dataRes = await getStudents(
    {
      q: (sp.q ?? "").slice(0, 100),
      className: sp.class && sp.class !== "all" ? sp.class : undefined,
      branch: requestedBranch,
      page,
      pageSize: PAGE_SIZE,
    },
    scopeRes.data,
  );

  if (!dataRes.ok) {
    if (dataRes.code === "UNAVAILABLE") {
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
              <p className="font-semibold">Student service unavailable</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {dataRes.message}
              </p>
            </div>
          </div>
        </Card>
      );
    }
    return (
      <div className="space-y-component py-4">
        <UnauthorizedState
          title="Branch access restricted"
          description={dataRes.message}
          backHref="/students"
          backLabel="View your authorized students"
        />
      </div>
    );
  }

  return <StudentsManager data={dataRes.data} />;
}

function TableSkeleton() {
  return (
    <div className="space-y-component" aria-busy="true">
      <span className="sr-only">Loading students...</span>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i} className="h-full flex-row items-center gap-3.5 p-4">
            <Skeleton className="size-10 shrink-0 rounded-lg" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-6 w-12" />
              <Skeleton className="h-3 w-24" />
            </div>
          </Card>
        ))}
      </div>
      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-9 w-28 rounded-lg" />
        </div>
        <div className="flex flex-wrap gap-2.5 border-b bg-muted/30 px-4 py-2.5">
          <Skeleton className="h-9 w-full rounded-lg sm:max-w-sm" />
          <Skeleton className="h-9 w-40 rounded-lg" />
          <Skeleton className="h-9 w-40 rounded-lg" />
        </div>
        <div className="space-y-2.5 p-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full rounded-lg" />
          ))}
        </div>
      </Card>
    </div>
  );
}

export default function StudentsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="space-y-component">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Students</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage enrolled students, classes, and contact records.
        </p>
      </div>
      <Suspense fallback={<TableSkeleton />}>
        <StudentsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
