"use client";

import dynamic from "next/dynamic";

function ChartSkeleton() {
  return <div className="h-72 animate-pulse rounded-2xl bg-white/60" />;
}

export const TrendCharts = dynamic(
  () => import("./dashboard-charts").then((m) => m.TrendCharts),
  { ssr: false, loading: () => <ChartSkeleton /> },
);

export const ClassDistribution = dynamic(
  () => import("./dashboard-charts").then((m) => m.ClassDistribution),
  { ssr: false, loading: () => <ChartSkeleton /> },
);

export const ExamPerformance = dynamic(
  () => import("./dashboard-charts").then((m) => m.ExamPerformance),
  { ssr: false, loading: () => <ChartSkeleton /> },
);