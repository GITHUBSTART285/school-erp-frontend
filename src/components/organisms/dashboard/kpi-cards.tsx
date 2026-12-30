import {
  Briefcase,
  CalendarCheck,
  CircleAlert,
  ClipboardList,
  GraduationCap,
  Receipt,
  UserPlus,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import type { Kpi } from "@/types/dashboard/dashboard.types";

const styles: Record<Kpi["key"], { icon: LucideIcon; color: string }> = {
  students: { icon: GraduationCap, color: "bg-blue-600" },
  teachers: { icon: Users, color: "bg-emerald-700" },
  attendance: { icon: CalendarCheck, color: "bg-violet-700" },
  fees: { icon: Wallet, color: "bg-orange-700" },
  pending: { icon: CircleAlert, color: "bg-red-600" },
  staff: { icon: Briefcase, color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300" },
  expenses: { icon: Receipt, color: "bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300" },
  enquiries: { icon: UserPlus, color: "bg-cyan-100 text-cyan-700 dark:bg-cyan-500/20 dark:text-cyan-300" },
  exams: { icon: ClipboardList, color: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300" },
};

const PRIMARY: Kpi["key"][] = ["students", "teachers", "attendance", "fees", "pending"];

function PrimaryCard({ kpi }: { kpi: Kpi }) {
  const { icon: Icon, color } = styles[kpi.key];

  return (
    <article className={`flex min-h-24 min-w-0 overflow-hidden rounded-lg text-white shadow-sm ${color}`}>
      <div className="flex w-16 shrink-0 items-center justify-center bg-black/15">
        <Icon className="size-8" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1 p-3">
        <p className="text-[11px] font-semibold uppercase leading-tight tracking-wide">{kpi.label}</p>
        <p className="font-display text-2xl font-bold leading-tight">{kpi.value}</p>
        <p className="text-xs leading-tight text-white/90">{kpi.note}</p>
      </div>
    </article>
  );
}

function SecondaryCard({ kpi }: { kpi: Kpi }) {
  const { icon: Icon, color } = styles[kpi.key];

  return (
    <article className="flex min-w-0 items-center gap-3 rounded-xl border bg-card p-3 shadow-sm">
      <div className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${color}`}>
        <Icon className="size-5" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <p className="font-display text-xl font-semibold leading-tight">{kpi.value}</p>
        <p className="text-sm leading-tight">{kpi.label}</p>
        <p className="text-xs text-muted-foreground">{kpi.note}</p>
      </div>
    </article>
  );
}

export function KpiCards({ items }: { items: Kpi[] }) {
  const primary = items.filter((kpi) => PRIMARY.includes(kpi.key));
  const secondary = items.filter((kpi) => !PRIMARY.includes(kpi.key));

  return (
    <div className="space-y-3">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        DEMO DATA · Backend integration pending
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {primary.map((kpi) => (
          <PrimaryCard key={kpi.key} kpi={kpi} />
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {secondary.map((kpi) => (
          <SecondaryCard key={kpi.key} kpi={kpi} />
        ))}
      </div>
    </div>
  );
}