import { formatLakh } from "@/lib/format";
import type { DashboardSummary } from "@/types/dashboard/dashboard.types";

const CIRCUMFERENCE = 2 * Math.PI * 40;

export function HeroCards({ data }: { data: DashboardSummary }) {
  const { attendance, fees } = data;

  return (
    <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
      <section className="grid items-center gap-5 rounded-2xl bg-navy-800 p-6 text-white sm:grid-cols-2">
        <div>
          <p className="text-xs uppercase tracking-widest text-blue-200">Today at school</p>
          <p className="mt-1 font-display text-6xl font-semibold leading-none">
            {attendance.percent}%
          </p>
          <p className="mt-1 text-sm text-blue-100">students present</p>
        </div>
        <dl className="space-y-2.5 text-sm">
          <div className="flex justify-between border-b border-white/15 pb-2">
            <dt className="text-blue-100">Present</dt>
            <dd className="font-semibold">{attendance.present.toLocaleString("en-IN")}</dd>
          </div>
          <div className="flex justify-between border-b border-white/15 pb-2">
            <dt className="text-blue-100">Absent</dt>
            <dd className="font-semibold">{attendance.absent}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-blue-100">Classes not yet marked</dt>
            <dd className="font-semibold text-orange-300">{attendance.unmarkedClasses}</dd>
          </div>
        </dl>
      </section>

      <section className="flex items-center gap-5 rounded-2xl border bg-card p-5 shadow-sm">
        <svg viewBox="0 0 100 100" className="size-28 shrink-0" role="img" aria-label={`${fees.percent} percent of fees collected`}>
          <g fill="none" strokeWidth="13" transform="rotate(-90 50 50)">
            <circle cx="50" cy="50" r="40" stroke="var(--border)" />
            <circle
              cx="50"
              cy="50"
              r="40"
              stroke="var(--info)"
              strokeLinecap="round"
           strokeDasharray={`${(fees.percent / 100) * CIRCUMFERENCE} ${CIRCUMFERENCE}`}
              
            />
          </g>
          <text x="50" y="56" textAnchor="middle" fontSize="18" fontWeight="700" fill="var(--foreground)">
            {fees.percent}%
          </text>
        </svg>
        <div>
          <p className="text-sm text-muted-foreground">Fee collected this term</p>
          <p className="font-display text-3xl font-semibold">{formatLakh(fees.collected)}</p>
          <p className="text-sm font-semibold text-red-700 dark:text-red-400">{formatLakh(fees.pending)} pending</p>
        </div>
      </section>
    </div>
  );
}