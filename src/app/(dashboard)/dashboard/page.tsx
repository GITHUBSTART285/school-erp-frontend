
import type { Metadata } from "next";
import Link from "next/link";

import { TodayDate } from "@/components/molecules/today-date";

import {
  ClassDistribution,
  ExamPerformance,
  TrendCharts,
} from "@/features/dashboard/components/charts-lazy";

import { HeroCards } from "@/features/dashboard/components/hero-cards";

import {
  AttendanceHeatmap,
  NeedsAttention,
  RecentActivity,
  UpcomingEvents,
} from "@/features/dashboard/components/info-panels";

import { KpiCards } from "@/features/dashboard/components/kpi-cards";

import {
  getAttentionItems,
  getDashboardCharts,
  getDashboardSummary,
  getRecentActivities,
  getUpcomingEvents,
} from "@/features/dashboard/services/dashboard.service";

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
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold">
            Welcome back, Super Admin
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            <TodayDate /> · here is what is happening at your school today.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-lg bg-blue-100 px-3 py-2 text-xs text-blue-900">
            <strong>Demo data</strong> · real data will come from the database
          </span>

          <Link
            href="/attendance"
            className="inline-flex h-10 items-center rounded-lg border border-navy-800 bg-white px-4 text-sm font-semibold hover:bg-paper"
          >
            Mark attendance
          </Link>

          <Link
            href="/students"
            className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:opacity-90"
          >
            Add student
          </Link>
        </div>
      </div>

      <HeroCards data={summary.data} />

      <KpiCards items={summary.data.kpis} />

      <TrendCharts data={charts.data} />

      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr_1fr]">
        <ClassDistribution data={charts.data.classes} />

        <ExamPerformance data={charts.data.exams} />

        <RecentActivity items={activities.data} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr_1fr]">
        <NeedsAttention items={attention.data} />

        <UpcomingEvents items={events.data} />

        <AttendanceHeatmap grid={charts.data.heatmap} />
      </div>
    </div>
  );
}



