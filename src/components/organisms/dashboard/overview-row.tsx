import Link from "next/link";
import { formatRupees } from "@/lib/format";
import { Amount } from "@/components/molecules/dashboard/amount";
import {
  BarChart3,
  CalendarCheck,
  CalendarDays,
  ClipboardList,
  GraduationCap,
  Settings,
  Users,
  Wallet,
} from "lucide-react";

import type {
  DashboardSummary,
  FinanceCashflow,
} from "@/types/dashboard/dashboard.types";

// TODO: backend judne par payment mode ka breakup API se aayega
const DEMO_MODES = [
  { label: "Cash", share: 0.25, tone: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" },
  { label: "UPI", share: 0.45, tone: "bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300" },
  { label: "Bank", share: 0.2, tone: "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300" },
  { label: "Cheque", share: 0.1, tone: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" },
];

const links = [
  { label: "Students", href: "/students", icon: GraduationCap, color: "bg-blue-600" },
  { label: "Teachers", href: "/teachers", icon: Users, color: "bg-emerald-700" },
  { label: "Attendance", href: "/attendance", icon: CalendarCheck, color: "bg-violet-700" },
  { label: "Fees", href: "/fees", icon: Wallet, color: "bg-orange-700" },
  { label: "Exams", href: "/examinations", icon: ClipboardList, color: "bg-sky-700" },
  { label: "Timetable", href: "/timetable", icon: CalendarDays, color: "bg-cyan-700" },
  { label: "Reports", href: "/reports", icon: BarChart3, color: "bg-red-600" },
  { label: "Settings", href: "/settings", icon: Settings, color: "bg-slate-600" },
];

const card = "min-w-0 rounded-xl border bg-card p-4 shadow-sm";



export function OverviewRow({
  fees,
  cashflow,
}: {
  fees: DashboardSummary["fees"];
  cashflow: FinanceCashflow[];
}) {
  const latest = cashflow.at(-1);

  return (
    <div className="grid gap-3 xl:grid-cols-3">
      <article className={card}>
        <h2 className="text-sm font-semibold">
          Fee Collection Overview{" "}
          <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
            (Demo)
          </span>
        </h2>
        <p className="mt-3 text-3xl font-bold text-emerald-700 dark:text-emerald-400">
          {formatRupees(fees.collected)}
        </p>
        <p className="text-xs text-muted-foreground">{fees.percent}% collected</p>

        <p className="mt-3 text-xs text-muted-foreground">Payment mode (Demo)</p>
        <div className="mt-1 grid grid-cols-2 gap-2">
          {DEMO_MODES.map((mode) => (
            <Amount
              key={mode.label}
              label={mode.label}
              value={Math.round(fees.collected * mode.share)}
              tone={mode.tone}
            />
          ))}
        </div>

        <div className="mt-2">
          <Amount label="Pending" value={fees.pending} tone="bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300" />
        </div>
      </article>

      <article className={card}>
        <h2 className="text-sm font-semibold">
          Income &amp; Expense{latest ? ` · ${latest.month}` : ""}{" "}
          <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
            (Demo)
          </span>
        </h2>
        {latest ? (
          <div className="mt-3 space-y-3">
            <Amount
              label="Net balance"
              value={latest.income - latest.expenses}
              tone="bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300"
            />
            <div className="grid grid-cols-2 gap-3">
              <Amount label="Income" value={latest.income} tone="bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" />
              <Amount label="Expense" value={latest.expenses} tone="bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300" />
            </div>
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">No data available</p>
        )}
      </article>

      <article className={card}>
        <h2 className="text-sm font-semibold">Quick Access</h2>
        <nav aria-label="Quick access" className="mt-3 grid grid-cols-4 gap-2">
          {links.map(({ label, href, icon: Icon, color }) => (
            <Link
              key={href}
              href={href}
              className="relative isolate flex min-h-24 min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border p-2 hover:shadow-md"
            >
              <span className={`absolute inset-0 -z-10 opacity-10 ${color}`} aria-hidden="true" />
              <span className={`flex size-11 items-center justify-center rounded-xl text-white shadow-sm ${color}`}>
                <Icon className="size-6" aria-hidden="true" />
              </span>
              <span className="max-w-full truncate text-xs font-semibold">{label}</span>
            </Link>
          ))}
        </nav>
      </article>
    </div>
  );
}