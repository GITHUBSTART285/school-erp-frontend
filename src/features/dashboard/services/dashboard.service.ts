
import { cacheLife, cacheTag } from "next/cache";

import { getAdmissionDashboardMetrics } from "@/features/admissions/services/admissions.service";
import { CLASS_NAMES } from "@/features/students/schemas/student.schema";
import type {
  Activity,
  ApiResponse,
  AttentionItem,
  DashboardCharts,
  DashboardSummary,
  EventItem,
} from "@/features/dashboard/types/dashboard.types";

/**
 * Dashboard service
 *
 * Current mode: Static demo data.
 * Future mode: Spring Boot dashboard API.
 *
 * Keep the response structure stable so UI components
 * do not need unnecessary changes during API integration.
 */

const ok = <T,>(data: T): ApiResponse<T> => ({
  success: true,
  data,
});

// --------------------------------------------------
// Attendance heatmap demo data
// --------------------------------------------------

const HEAT_PATTERN = [
  "33233",
  "32333",
  "23332",
  "33332",
  "33323",
  "23333",
  "33233",
  "33332",
  "22333",
  "33323",
  "32333",
  "33333",
  "23323",
  "33232",
  "32233",
] as const;

const HEATMAP = HEAT_PATTERN.map((pattern) =>
  [...pattern].map(Number).concat(2),
);

// --------------------------------------------------
// Dashboard summary
// --------------------------------------------------

const SUMMARY: DashboardSummary = {
  attendance: {
    percent: 94.2,
        present: 1099,
    absent: 68,
    unmarkedClasses: 3,
  },

  fees: {
    collected: 840000,
    pending: 210000,
    percent: 80,
  },

  kpis: [
    {
      key: "students",
      label: "Active Students",
      value: "1,248",
      note: "↑ 5% vs last year",
      positive: true,
      spark: [28, 24, 26, 16, 18, 6],
    },
    {
      key: "teachers",
      label: "Teachers",
      value: "86",
      note: "↑ 2% vs last year",
      positive: true,
      spark: [26, 22, 25, 18, 14, 10],
    },
    {
      key: "staff",
      label: "Staff",
      value: "42",
      note: "↑ 1% vs last year",
      positive: true,
      spark: [24, 26, 20, 22, 16, 12],
    },
    {
      key: "attendance",
      label: "Today's Attendance",
      value: "94.2%",
      note: "↑ 1.1% vs yesterday",
      positive: true,
      spark: [26, 16, 22, 10, 14, 6],
    },
    {
      key: "fees",
      label: "Monthly Fee Collection",
      value: "₹8.4L",
      note: "↑ 8.5% this month",
      positive: true,
      spark: [28, 20, 24, 12, 16, 8],
    },
    {
      key: "pending",
      label: "Pending Dues",
      value: "₹2.1L",
      note: "31 invoices overdue",
      positive: false,
      spark: [8, 18, 10, 22, 14, 24],
    },
    {
      key: "expenses",
      label: "Monthly Expenses",
      value: "₹3.2L",
      note: "Demo data",
      positive: false,
      spark: [12, 16, 14, 20, 18, 22],
    },
    {
      key: "enquiries",
      label: "Open Admission Enquiries",
      value: "48",
      note: "Demo data",
      positive: true,
      spark: [10, 14, 12, 18, 20, 24],
    },
    {
      key: "exams",
      label: "Upcoming Exams",
      value: "3",
      note: "Scheduled exams",
      positive: true,
      spark: [24, 22, 26, 14, 16, 8],
    },
  ],
};

// --------------------------------------------------
// Dashboard charts and analytics
// --------------------------------------------------

const CHARTS: DashboardCharts = {
  // Admission trend
  admissions: [
    { month: "Apr", value: 80 },
    { month: "May", value: 95 },
    { month: "Jun", value: 120 },
    { month: "Jul", value: 140 },
    { month: "Aug", value: 160 },
    { month: "Sep", value: 145 },
    { month: "Oct", value: 130 },
  ],

  // Attendance trend
  attendance: [
    { day: "Mon", value: 88 },
    { day: "Tue", value: 90 },
    { day: "Wed", value: 92 },
    { day: "Thu", value: 94 },
    { day: "Fri", value: 95 },
    { day: "Sat", value: 93 },
    { day: "Sun", value: 94 },
  ],

  // Monthly fee collection (₹ lakh)
  fees: [
    { month: "Apr", amount: 4.2 },
    { month: "May", amount: 4.8 },
    { month: "Jun", amount: 5.1 },
    { month: "Jul", amount: 5.6 },
    { month: "Aug", amount: 6.1 },
    { month: "Sep", amount: 7.0 },
    { month: "Oct", amount: 8.4 },
  ],

  // City / branch comparison
  branchComparison: [
    {
      branchId: "demo-branch-1",
      branchName: "Branch A",
      students: 520,
      attendance: 95,
      feeCollection: 420000,
    },
    {
      branchId: "demo-branch-2",
      branchName: "Branch B",
      students: 430,
      attendance: 93,
      feeCollection: 310000,
    },
    {
      branchId: "demo-branch-3",
      branchName: "Branch C",
      students: 298,
      attendance: 94,
      feeCollection: 110000,
    },
  ],

  // Admission conversion funnel
  admissionsFunnel: [
    { stage: "Enquiries", count: 240 },
    { stage: "Applications", count: 160 },
    { stage: "Interactions", count: 110 },
    { stage: "Admissions", count: 72 },
  ],

  // Monthly income vs expenses (₹)
  financeCashflow: [
    { month: "Apr", income: 420000, expenses: 260000 },
    { month: "May", income: 480000, expenses: 280000 },
    { month: "Jun", income: 510000, expenses: 300000 },
    { month: "Jul", income: 560000, expenses: 320000 },
    { month: "Aug", income: 610000, expenses: 340000 },
    { month: "Sep", income: 700000, expenses: 310000 },
    { month: "Oct", income: 840000, expenses: 320000 },
  ],

  // Existing class distribution
  classes: [
    { name: "Nursery", value: 12, color: "#1d4ed8" },
    { name: "Primary", value: 28, color: "#60a5fa" },
    { name: "Middle", value: 32, color: "#059669" },
    { name: "Secondary", value: 18, color: "#ea580c" },
    { name: "Senior Sec.", value: 10, color: "#7c3aed" },
  ],

  // Existing exam performance
  exams: [
    { name: CLASS_NAMES[8], appeared: 98, pass: 85 },
    { name: CLASS_NAMES[9], appeared: 96, pass: 82 },
    { name: CLASS_NAMES[10], appeared: 94, pass: 80 },
    { name: CLASS_NAMES[11], appeared: 92, pass: 81 },
    { name: CLASS_NAMES[12], appeared: 90, pass: 82 },
  ],

  heatmap: HEATMAP,
};

// --------------------------------------------------
// Recent activity demo data
// --------------------------------------------------

const ACTIVITIES: Activity[] = [
  {
    id: "activity-1",
    type: "admission",
    text: "New admission recorded",
    time: "2 hrs ago",
    actor: "Admin",
    branchName: "Branch A",
  },
  {
    id: "activity-2",
    type: "payment",
    text: "Fee payment received: ₹25,000",
    time: "3 hrs ago",
    actor: "Accounts",
    branchName: "Branch A",
  },
  {
    id: "activity-3",
    type: "attendance",
    text: `Attendance updated for ${CLASS_NAMES[10]}`,
    time: "4 hrs ago",
    actor: "Teacher",
    branchName: "Branch B",
  },
  {
    id: "activity-4",
    type: "announcement",
    text: "Parent-teacher meeting announcement",
    time: "5 hrs ago",
    actor: "Admin",
    branchName: "Branch A",
  },
];

// --------------------------------------------------
// Attention items
// --------------------------------------------------

const ATTENTION: AttentionItem[] = [
  {
    id: "attention-1",
    count: 31,
    text: "Invoices overdue 15+ days",
    tone: "warn",
  },
  {
    id: "attention-2",
    count: 1,
    text: "Attendance correction pending",
    tone: "notice",
  },
];

// --------------------------------------------------
// Upcoming events
// --------------------------------------------------

const EVENTS: EventItem[] = [
  {
    id: "event-1",
    month: "Jan",
    day: "05",
    title: "Upcoming examination",
    meta: "Academic schedule · Demo",
  },
  {
    id: "event-2",
    month: "Jan",
    day: "12",
    title: "Academic review",
    meta: "School administration · Demo",
  },
];

// --------------------------------------------------
// Dashboard service functions
// --------------------------------------------------

export async function getDashboardSummary(): Promise<
  ApiResponse<DashboardSummary>
> {
  "use cache";
  cacheTag("admissions");
  cacheLife("hours");

  const { openEnquiries } = await getAdmissionDashboardMetrics();

  return ok({
    ...SUMMARY,
    kpis: SUMMARY.kpis.map((kpi) =>
      kpi.key === "enquiries"
        ? { ...kpi, value: openEnquiries.toLocaleString("en-IN") }
        : kpi,
    ),
  });
}

export async function getDashboardCharts(): Promise<
  ApiResponse<DashboardCharts>
> {
  "use cache";
  cacheTag("admissions");
  cacheLife("hours");

  const { funnel } = await getAdmissionDashboardMetrics();

  return ok({
    ...CHARTS,
    admissionsFunnel: funnel,
  });
}

export async function getRecentActivities(): Promise<
  ApiResponse<Activity[]>
> {
  "use cache";
  cacheLife("hours");

  return ok(ACTIVITIES);
}

export async function getAttentionItems(): Promise<
  ApiResponse<AttentionItem[]>
> {
  "use cache";
  cacheLife("hours");

  return ok(ATTENTION);
}

export async function getUpcomingEvents(): Promise<
  ApiResponse<EventItem[]>
> {
  "use cache";
  cacheLife("hours");

  return ok(EVENTS);
}
