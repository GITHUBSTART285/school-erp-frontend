import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AlertTriangle, Info, RotateCcw } from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { buttonVariants } from "@/components/atoms/button";
import { Card } from "@/components/atoms/card";
import { Skeleton } from "@/components/atoms/skeleton";
import { TodayDate } from "@/components/molecules/today-date";
import { UnauthorizedState } from "@/components/molecules/unauthorized-state";
import { AttendanceRow } from "@/components/organisms/dashboard/attendance-row";
import {
  AdmissionsFunnel,
  BranchComparison,
  ExamPerformance,
  FinanceCashflow,
  TrendCharts,
} from "@/components/organisms/dashboard/charts-lazy";
import { DashboardContextBar } from "@/components/organisms/dashboard/dashboard-context-bar";
import {
  NeedsAttention,
  RecentActivity,
  UpcomingEvents,
} from "@/components/organisms/dashboard/info-panels";
import { KpiCards } from "@/components/organisms/dashboard/kpi-cards";
import { OverviewRow } from "@/components/organisms/dashboard/overview-row";
import { SuperAdminSection } from "@/components/organisms/dashboard/super-admin-section";
import { getPostLoginRoute } from "@/lib/auth-redirect";
import { getCurrentUser } from "@/lib/auth-session";
import { hasRole } from "@/lib/rbac";
import { cn } from "@/lib/utils";
import { getDashboardSnapshot } from "@/services/dashboard/dashboard.service";

export const metadata: Metadata = {
  title: "Dashboard",
};

type SearchParams = Promise<{ branch?: string; year?: string }>;

async function DashboardContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await connection();
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (!hasRole(user, "SUPER_GROUP_ADMIN")) {
    return (
      <div className="space-y-component py-4">
        <UnauthorizedState
          title="Super Admin dashboard restricted"
          description="Only Super / Group Admin accounts can access the global dashboard."
          backHref={getPostLoginRoute(user)}
          backLabel="Go to your workspace"
        />
      </div>
    );
  }

  const sp = await searchParams;
  const snapshotRes = await getDashboardSnapshot(user, {
    branchId: sp.branch ?? null,
    academicYearId: sp.year ?? null,
  });

  if (!snapshotRes.ok) {
    return (
      <div className="space-y-4">
        <section>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            School Dashboard
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            <TodayDate /> · School performance and operations overview
          </p>
        </section>

        {snapshotRes.context ? (
          <DashboardContextBar context={snapshotRes.context} />
        ) : null}

        <Card className="p-6">
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-lg border border-warning/30 bg-warning/10 p-4 text-sm text-foreground sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="mt-0.5 size-5 shrink-0 text-warning"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="font-semibold">
                  {snapshotRes.code === "UNAVAILABLE"
                    ? "Dashboard analytics unavailable"
                    : "Invalid dashboard filter"}
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {snapshotRes.message}
                </p>
              </div>
            </div>
            {snapshotRes.context ? (
              <Link
                href="/dashboard"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "shrink-0 gap-1.5 self-start",
                )}
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                Reset to Organization-Wide
              </Link>
            ) : null}
          </div>
        </Card>
      </div>
    );
  }

  const { context, hasMetrics, unavailableReason, summary, charts, activities, attention, events } =
    snapshotRes.data;

  return (
    <div className="space-y-4">
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            School Dashboard
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            <TodayDate /> · School performance and operations overview
          </p>
        </div>

        <Badge variant="outline" className="px-3 py-1.5 text-xs font-medium text-muted-foreground">
          Demo data · Backend integration pending
        </Badge>
      </section>

      <DashboardContextBar context={context} />

      {!hasMetrics || !summary || !charts ? (
        <Card className="p-6">
          <div
            role="status"
            className="flex flex-col gap-3 rounded-lg border border-border bg-muted/40 p-4 text-sm text-foreground sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <Info
                className="mt-0.5 size-5 shrink-0 text-info"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="font-semibold">
                  {context.isOrganizationWide
                    ? `Analytics unavailable for AY ${context.selectedAcademicYear?.label ?? ""}`
                    : `Branch analytics pending for ${context.selectedBranch?.name ?? ""}`}
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {unavailableReason}
                </p>
                {context.selectedBranch ? (
                  <p className="pt-1 font-mono text-[11px] text-muted-foreground">
                    Branch ID: {context.selectedBranch.id} · Code:{" "}
                    {context.selectedBranch.code} · Status:{" "}
                    {context.selectedBranch.isActive ? "Active" : "Inactive"}
                  </p>
                ) : null}
              </div>
            </div>
            <Link
              href="/dashboard"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "shrink-0 gap-1.5 self-start",
              )}
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Reset to Organization-Wide
            </Link>
          </div>
        </Card>
      ) : (
        <>
          <SuperAdminSection summary={summary} />

          <section aria-label="School summary metrics">
            <KpiCards items={summary.kpis} />
          </section>

          <section aria-label="Fees, finance and shortcuts">
            <OverviewRow
              fees={summary.fees}
              cashflow={charts.financeCashflow}
            />
          </section>

          <section
            aria-label="Attendance and recent activity"
            className="grid gap-3 xl:grid-cols-3"
          >
            <AttendanceRow attendance={summary.attendance} />
            <RecentActivity items={activities} />
          </section>

          <section
            aria-label="Attendance and fee collection trends"
            className="space-y-3"
          >
            <h2 className="text-base font-semibold">Performance trends</h2>
            <TrendCharts data={charts} />
          </section>

          <section
            aria-label="Branch and admission analytics"
            className="space-y-3"
          >
            <h2 className="text-base font-semibold">
              Branch and admission analytics
            </h2>
            <div className="grid gap-4 xl:grid-cols-2">
              <BranchComparison data={charts.branchComparison} />
              <AdmissionsFunnel data={charts.admissionsFunnel} />
            </div>
          </section>

          <section aria-label="Financial analytics" className="space-y-3">
            <h2 className="text-base font-semibold">Financial overview</h2>
            <FinanceCashflow data={charts.financeCashflow} />
          </section>

          <section aria-label="Examination performance" className="space-y-3">
            <h2 className="text-base font-semibold">Academic performance</h2>
            <ExamPerformance data={charts.exams} />
          </section>

          <section aria-label="Pending tasks and upcoming events">
            <div className="grid gap-4 xl:grid-cols-2">
              <NeedsAttention items={attention} />
              <UpcomingEvents items={events} />
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <span className="sr-only">Loading dashboard...</span>
      <Skeleton className="h-14 w-64" />
      <Skeleton className="h-16 w-full rounded-xl" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton key={index} className="h-24 w-full rounded-lg" />
        ))}
      </div>
      <Card className="p-6">
        <Skeleton className="h-48 w-full rounded-lg" />
      </Card>
    </div>
  );
}

export default function DashboardPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent searchParams={searchParams} />
    </Suspense>
  );
}
