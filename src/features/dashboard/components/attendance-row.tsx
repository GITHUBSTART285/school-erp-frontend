import Link from "next/link";

import { StaffAttendanceCard } from "@/features/dashboard/components/staff-attendance-card";
import { CLASS_NAMES } from "@/features/students/schemas/student.schema";
import type { DashboardSummary } from "@/features/dashboard/types/dashboard.types";

const card = "min-w-0 rounded-xl border bg-card p-4 shadow-sm";

// TODO: backend judne par yeh demo values API se aayengi
const DEMO_LATE = 24;
const DEMO_CLASSES: (number | null)[] = [
  94, 95, 93, 96, 93, 95, 92, 97, 94, 91, 95, 94, null, null, null,
];

function getShortClassLabel(className: string): string {
  if (className === "Nursery") return "N";
  if (className.startsWith("Class ")) return className.slice(6);
  return className;
}

function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className={`rounded-lg p-2 text-center ${tone}`}>
      <p className="text-xl font-bold">{value.toLocaleString("en-IN")}</p>
      <p className="text-[11px] font-semibold uppercase">{label}</p>
    </div>
  );
}

export function AttendanceRow({
  attendance,
}: {
  attendance: DashboardSummary["attendance"];
}) {
  return (
    <>
      <article className={card}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Student Attendance · Today</h2>
          <Link href="/attendance" className="text-xs font-semibold text-blue-700 dark:text-blue-400">
            Mark →
          </Link>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Present" value={attendance.present} tone="bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" />
          <Stat label="Absent" value={attendance.absent} tone="bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300" />
          <Stat label="Late" value={DEMO_LATE} tone="bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" />
          <Stat label="Unmarked classes" value={attendance.unmarkedClasses} tone="bg-slate-100 text-slate-700 dark:bg-slate-500/15 dark:text-slate-300" />
        </div>

        <p className="mt-4 text-xs text-muted-foreground">Class-wise present % (Demo)</p>
        <ul className="mt-2 flex h-32 items-end gap-1">
          {CLASS_NAMES.map((className, index) => {
            const percent = DEMO_CLASSES[index] ?? null;
            return (
              <li
                key={className}
                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
                title={`${className}: ${percent === null ? "unmarked" : `${percent}%`}`}
              >
                <span
                  className={`w-full rounded-t ${percent === null ? "bg-slate-200 dark:bg-slate-700" : "bg-emerald-600"}`}
                  style={{ height: `${percent ?? 8}%` }}
                  aria-hidden="true"
                />
                <span className="text-[9px] leading-none text-muted-foreground">
                  {getShortClassLabel(className)}
                </span>
                <span className="sr-only">
                  {className}: {percent === null ? "unmarked" : `${percent}%`}
                </span>
              </li>
            );
          })}
        </ul>
      </article>

      <StaffAttendanceCard />
    </>
  );
}