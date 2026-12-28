
"use client";

import dynamic from "next/dynamic";

function ChartSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading chart"
      className="h-72 animate-pulse rounded-2xl border bg-card"
    />
  );
}

export const TrendCharts = dynamic(
  () => import("@/components/organisms/dashboard/dashboard-charts").then((module) => module.TrendCharts),
  {
    ssr: false,
    loading: () => <ChartSkeleton />,
  },
);

export const BranchComparison = dynamic(
  () =>
    import("@/components/organisms/dashboard/dashboard-charts").then(
      (module) => module.BranchComparison,
    ),
  {
    ssr: false,
    loading: () => <ChartSkeleton />,
  },
);

export const AdmissionsFunnel = dynamic(
  () =>
    import("@/components/organisms/dashboard/dashboard-charts").then(
      (module) => module.AdmissionsFunnel,
    ),
  {
    ssr: false,
    loading: () => <ChartSkeleton />,
  },
);

export const FinanceCashflow = dynamic(
  () =>
    import("@/components/organisms/dashboard/dashboard-charts").then(
      (module) => module.FinanceCashflow,
    ),
  {
    ssr: false,
    loading: () => <ChartSkeleton />,
  },
);

export const ClassDistribution = dynamic(
  () =>
    import("@/components/organisms/dashboard/dashboard-charts").then(
      (module) => module.ClassDistribution,
    ),
  {
    ssr: false,
    loading: () => <ChartSkeleton />,
  },
);

export const ExamPerformance = dynamic(
  () =>
    import("@/components/organisms/dashboard/dashboard-charts").then(
      (module) => module.ExamPerformance,
    ),
  {
    ssr: false,
    loading: () => <ChartSkeleton />,
  },
);
