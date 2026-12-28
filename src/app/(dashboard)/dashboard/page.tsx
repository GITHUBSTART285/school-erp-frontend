import type { Metadata } from "next";

import { TodayDate } from "@/components/molecules/today-date";

import { AttendanceRow } from "@/components/organisms/dashboard/attendance-row";
import {
  AdmissionsFunnel,
  BranchComparison,
  ExamPerformance,
  FinanceCashflow,
  TrendCharts,
} from "@/components/organisms/dashboard/charts-lazy";
import { NeedsAttention, RecentActivity, UpcomingEvents } from "@/components/organisms/dashboard/info-panels";
import { KpiCards } from "@/components/organisms/dashboard/kpi-cards";
import { OverviewRow } from "@/components/organisms/dashboard/overview-row";
import { SuperAdminSection } from "@/components/organisms/dashboard/super-admin-section";
import {
  getAttentionItems,
  getDashboardCharts,
  getDashboardSummary,
  getRecentActivities,
  getUpcomingEvents,
} from "@/services/dashboard/dashboard.service";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const [summary, charts, activities, attention, events] = await Promise.all([
    getDashboardSummary(),
    getDashboardCharts(),
    getRecentActivities(),
    getAttentionItems(),
    getUpcomingEvents(),
  ]);

  return (
    <div className="space-y-4">
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            School Dashboard
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            <TodayDate /> Â· School performance and operations overview
          </p>
        </div>

        <span className="rounded-lg border bg-card px-3 py-2 text-xs font-medium text-muted-foreground">
          Demo data Â· Backend integration pending
        </span>
      </section>

      <SuperAdminSection summary={summary.data} />

      <section aria-label="School summary metrics">
        <KpiCards items={summary.data.kpis} />
      </section>

      <section aria-label="Fees, finance and shortcuts">
        <OverviewRow
          fees={summary.data.fees}
          cashflow={charts.data.financeCashflow}
        />
      </section>

      <section aria-label="Attendance and recent activity" className="grid gap-3 xl:grid-cols-3">
        <AttendanceRow attendance={summary.data.attendance} />
        <RecentActivity items={activities.data} />
      </section>

      
      <section aria-label="Attendance and fee collection trends" className="space-y-3">
        <h2 className="text-base font-semibold">Performance trends</h2>
        <TrendCharts data={charts.data} />
      </section>

      <section aria-label="Branch and admission analytics" className="space-y-3">
        <h2 className="text-base font-semibold">Branch and admission analytics</h2>
        <div className="grid gap-4 xl:grid-cols-2">
          <BranchComparison data={charts.data.branchComparison} />
          <AdmissionsFunnel data={charts.data.admissionsFunnel} />
        </div>
      </section>

      <section aria-label="Financial analytics" className="space-y-3">
        <h2 className="text-base font-semibold">Financial overview</h2>
        <FinanceCashflow data={charts.data.financeCashflow} />
      </section>

      <section aria-label="Examination performance" className="space-y-3">
        <h2 className="text-base font-semibold">Academic performance</h2>
        <ExamPerformance data={charts.data.exams} />
      </section>

      <section aria-label="Pending tasks and upcoming events">
        <div className="grid gap-4 xl:grid-cols-2">
          <NeedsAttention items={attention.data} />
          <UpcomingEvents items={events.data} />
        </div>
      </section>
    </div>
  );
}