"use client";

import Link from "next/link";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type DepartmentAttendance = {
  department: string;
  present: number;
  absent: number;
  late: number;
  unmarked: number;
};

// TEMPORARY: demo data, backend aane par hatana hai.
const DEMO_DATA: DepartmentAttendance[] = [
  { department: "Others", present: 0, absent: 0, late: 0, unmarked: 59 },
  { department: "Driver", present: 0, absent: 0, late: 0, unmarked: 7 },
  { department: "Math", present: 0, absent: 0, late: 0, unmarked: 1 },
  { department: "Vice Principal", present: 0, absent: 0, late: 0, unmarked: 1 },
  { department: "Science", present: 0, absent: 0, late: 0, unmarked: 1 },
];

const SERIES = [
  { key: "absent", label: "Absent", color: "var(--destructive)", tone: "border-red-100 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300" },
  { key: "late", label: "Late", color: "var(--warning)", tone: "border-amber-100 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300" },
  { key: "present", label: "Present", color: "var(--success)", tone: "border-emerald-100 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300" },
  { key: "unmarked", label: "Unmarked", color: "var(--muted-foreground)", tone: "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-500/30 dark:bg-slate-500/15 dark:text-slate-300" },
] as const;

const STAT_ORDER = ["present", "absent", "late", "unmarked"] as const;

export function StaffAttendanceCard({ data = DEMO_DATA }: { data?: DepartmentAttendance[] }) {
  return (
    <article className="min-w-0 rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-sky-500 ring-4 ring-sky-100 dark:ring-sky-500/20" aria-hidden="true" />
            <span className="text-[11px] font-bold text-sky-700 dark:text-sky-400">DEMO</span>
            <h2 className="text-sm font-semibold">Staff Attendance</h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Department-wise · Today</p>
        </div>
        <Link
          href="/attendance"
          className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
        >
          Mark →
        </Link>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STAT_ORDER.map((key) => {
          const item = SERIES.find((series) => series.key === key)!;
          const total = data.reduce((sum, row) => sum + row[key], 0);
          return (
            <div key={key} className={`rounded-lg border p-2 text-center ${item.tone}`}>
              <p className="text-xl font-bold">{total.toLocaleString("en-IN")}</p>
              <p className="text-[11px] font-semibold uppercase">{item.label}</p>
            </div>
          );
        })}
      </div>

      <div
        className="mt-3 h-40"
        role="img"
        aria-label="Department-wise staff attendance chart"
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis
              dataKey="department"
              interval={0}
              angle={-20}
              textAnchor="end"
              height={42}
              tickLine={false}
              tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "var(--popover)",
                borderColor: "var(--border)",
                color: "var(--popover-foreground)",
                borderRadius: "var(--radius)",
              }}
              labelStyle={{ color: "var(--popover-foreground)" }}
            />
            {SERIES.map((series) => (
              <Bar
                key={series.key}
                dataKey={series.key}
                name={series.label}
                stackId="staff"
                fill={series.color}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      {data.length > 0 ? (
        <ul className="sr-only">
          {data.map((row) => (
            <li key={row.department}>
              {row.department}: {row.present} present, {row.absent} absent,{" "}
              {row.late} late, {row.unmarked} unmarked
            </li>
          ))}
        </ul>
      ) : null}

      <ul className="mt-2 flex flex-wrap justify-center gap-3 text-xs text-muted-foreground">
        {SERIES.map((series) => (
          <li key={series.key} className="flex items-center gap-1">
            <span className="size-2" style={{ backgroundColor: series.color }} aria-hidden="true" />
            {series.label}
          </li>
        ))}
      </ul>
    </article>
  );
}