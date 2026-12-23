import { cacheLife } from "next/cache";
import type {
  Activity,
  ApiResponse,
  AttentionItem,
  DashboardCharts,
  DashboardSummary,
  EventItem,
} from "@/features/dashboard/types/dashboard.types";

// STATIC DATA. Backend aane par har function mein api-client se
// GET /dashboard/summary, /attendance, /fees, /admissions, /activities call hoga.
// Pages ko badalna nahi padega.

const ok = <T,>(data: T): ApiResponse<T> => ({ success: true, data });

const HEAT_PATTERN = [
  "33332", "33323", "23333", "33233", "33332", "22333",
  "33323", "32333", "33333", "23323", "33232", "32233",
];

const SUMMARY: DashboardSummary = {
  attendance: { percent: 94.2, present: 1176, absent: 72, unmarkedClasses: 3 },
  fees: { collected: 840000, pending: 210000, percent: 80 },
  kpis: [
    { key: "students", label: "Students", value: "1,248", note: "â†‘ 5% vs last year", positive: true, spark: [28, 24, 26, 16, 18, 6] },
    { key: "teachers", label: "Teachers", value: "86", note: "â†‘ 2% vs last year", positive: true, spark: [26, 22, 25, 18, 14, 10] },
    { key: "employees", label: "Employees", value: "42", note: "â†‘ 1% vs last year", positive: true, spark: [24, 26, 20, 22, 16, 12] },
    { key: "classes", label: "Classes", value: "32", note: "8 departments", positive: true, spark: [18, 18, 17, 18, 17, 17] },
    { key: "attendance", label: "Today's Attendance", value: "94.2%", note: "â†‘ 1.1% vs yesterday", positive: true, spark: [26, 16, 22, 10, 14, 6] },
    { key: "fees", label: "Fee Collection", value: "â‚¹8.4L", note: "â†‘ 8.5% this month", positive: true, spark: [28, 20, 24, 12, 16, 8] },
    { key: "pending", label: "Pending Fees", value: "â‚¹2.1L", note: "31 invoices overdue", positive: false, spark: [8, 18, 10, 22, 14, 24] },
    { key: "exams", label: "Upcoming Exams", value: "3", note: "Next: Thu 4 Dec", positive: true, spark: [24, 22, 26, 14, 16, 8] },
  ],
};

const CHARTS: DashboardCharts = {
  admissions: [
    { month: "Apr", value: 80 }, { month: "May", value: 95 },
    { month: "Jun", value: 120 }, { month: "Jul", value: 140 },
    { month: "Aug", value: 160 }, { month: "Sep", value: 145 },
    { month: "Oct", value: 130 },
  ],
  attendance: [
    { day: "Mon", value: 88 }, { day: "Tue", value: 90 },
    { day: "Wed", value: 92 }, { day: "Thu", value: 94 },
    { day: "Fri", value: 95 }, { day: "Sat", value: 93 },
    { day: "Sun", value: 94 },
  ],
  fees: [
    { month: "Apr", amount: 4.2 }, { month: "May", amount: 4.8 },
    { month: "Jun", amount: 5.1 }, { month: "Jul", amount: 5.6 },
    { month: "Aug", amount: 6.1 }, { month: "Sep", amount: 7.0 },
    { month: "Oct", amount: 8.4 },
  ],
  classes: [
    { name: "Nursery", value: 12, color: "#1d4ed8" },
    { name: "Primary", value: 28, color: "#60a5fa" },
    { name: "Middle", value: 32, color: "#059669" },
    { name: "Secondary", value: 18, color: "#ea580c" },
    { name: "Senior Sec.", value: 10, color: "#7c3aed" },
  ],
  exams: [
    { name: "Class 6", appeared: 98, pass: 85 },
    { name: "Class 7", appeared: 96, pass: 82 },
    { name: "Class 8", appeared: 94, pass: 80 },
    { name: "Class 9", appeared: 92, pass: 81 },
    { name: "Class 10", appeared: 90, pass: 82 },
  ],
  heatmap: HEAT_PATTERN.map((p) => [...p].map(Number).concat(2)),
};

const ACTIVITIES: Activity[] = [
  { id: "1", type: "admission", text: "New admission: Aarav Sharma", time: "2 hrs ago" },
  { id: "2", type: "payment", text: "Fee received â‚¹25,000 (#FEE-1045)", time: "3 hrs ago" },
  { id: "3", type: "attendance", text: "Attendance updated: Class 8, 92%", time: "4 hrs ago" },
  { id: "4", type: "announcement", text: "Announcement: Parent-Teacher Meet", time: "5 hrs ago" },
  { id: "5", type: "event", text: "Event: Science Exhibition on 28 Nov", time: "1 day ago" },
];

const ATTENTION: AttentionItem[] = [
  { id: "1", count: 4, text: "Leave requests awaiting approval", tone: "warn" },
  { id: "2", count: 31, text: "Invoices overdue 15+ days", tone: "warn" },
  { id: "3", count: 2, text: "Result sets ready to publish", tone: "info" },
  { id: "4", count: 1, text: "Attendance correction", tone: "notice" },
];

const EVENTS: EventItem[] = [
  { id: "1", month: "Dec", day: "04", title: "Mid-term Mathematics", meta: "Class 9-10 Â· 10:00" },
  { id: "2", month: "Dec", day: "09", title: "Parent-teacher meeting", meta: "Classes 1-5 Â· Main hall" },
  { id: "3", month: "Dec", day: "20", title: "Annual Day", meta: "Whole school Â· 5:00 PM" },
];

export async function getDashboardSummary() {
  "use cache";
  cacheLife("hours");
  return ok(SUMMARY);
}

export async function getDashboardCharts() {
  "use cache";
  cacheLife("hours");
  return ok(CHARTS);
}

export async function getRecentActivities() {
  "use cache";
  cacheLife("hours");
  return ok(ACTIVITIES);
}

export async function getAttentionItems() {
  "use cache";
  cacheLife("hours");
  return ok(ATTENTION);
}

export async function getUpcomingEvents() {
  "use cache";
  cacheLife("hours");
  return ok(EVENTS);
}