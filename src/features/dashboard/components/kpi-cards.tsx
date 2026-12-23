import {
  Briefcase,
  CalendarCheck,
  CircleAlert,
  ClipboardList,
  GraduationCap,
  School,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { Kpi } from "@/features/dashboard/types/dashboard.types";

const styles: Record<Kpi["key"], { icon: LucideIcon; tile: string; stroke: string }> = {
  students: { icon: GraduationCap, tile: "bg-blue-100 text-blue-700", stroke: "#2f5bd8" },
  teachers: { icon: Users, tile: "bg-violet-100 text-violet-700", stroke: "#7c3aed" },
  employees: { icon: Briefcase, tile: "bg-emerald-100 text-emerald-700", stroke: "#059669" },
  classes: { icon: School, tile: "bg-orange-100 text-orange-700", stroke: "#ea580c" },
  attendance: { icon: CalendarCheck, tile: "bg-emerald-100 text-emerald-700", stroke: "#059669" },
  fees: { icon: Wallet, tile: "bg-violet-100 text-violet-700", stroke: "#7c3aed" },
  pending: { icon: CircleAlert, tile: "bg-red-100 text-red-700", stroke: "#dc2626" },
  exams: { icon: ClipboardList, tile: "bg-sky-100 text-sky-700", stroke: "#0284c7" },
};

function Sparkline({ points, color }: { points: number[]; color: string }) {
  const w = 70;
  const h = 34;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const coords = points
    .map((v, i) => {
      const x = (i / Math.max(points.length - 1, 1)) * w;
      const y = 4 + ((v - min) / (max - min || 1)) * (h - 8);
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg aria-hidden="true" width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0">
      <polyline points={coords} fill="none" stroke={color} strokeWidth="2" />
    </svg>
  );
}

export function KpiCards({ items }: { items: Kpi[] }) {
  return (
    <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((k) => {
        const s = styles[k.key];
        return (
          <div
            key={k.key}
            className="flex items-center gap-3.5 rounded-2xl border bg-card p-4 shadow-sm"
          >
            <div className={`flex size-12 shrink-0 items-center justify-center rounded-2xl ${s.tile}`}>
              <s.icon className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-display text-2xl font-semibold leading-tight">{k.value}</p>
              <p className="truncate text-sm text-muted-foreground">{k.label}</p>
              <p
                className={`text-xs font-semibold ${k.positive ? "text-emerald-700" : "text-red-700"}`}
              >
                {k.note}
              </p>
            </div>
            <Sparkline points={k.spark} color={s.stroke} />
          </div>
        );
      })}
    </div>
  );
}