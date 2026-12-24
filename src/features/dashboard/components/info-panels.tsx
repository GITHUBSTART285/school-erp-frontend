import { Fragment } from "react";
import { Bell, CalendarCheck, CalendarDays, IndianRupee, UserPlus } from "lucide-react";
import { Panel } from "@/components/molecules/panel";
import type { Activity, AttentionItem, EventItem } from "@/features/dashboard/types/dashboard.types";

const activityStyle = {
  admission: { icon: UserPlus, color: "bg-blue-100 text-blue-700" },
  payment: { icon: IndianRupee, color: "bg-emerald-100 text-emerald-700" },
  attendance: { icon: CalendarCheck, color: "bg-violet-100 text-violet-700" },
  announcement: { icon: Bell, color: "bg-orange-100 text-orange-700" },
  event: { icon: CalendarDays, color: "bg-sky-100 text-sky-700" },
};

export function RecentActivity({ items }: { items: Activity[] }) {
  return (
    <article className="min-w-0 rounded-xl border bg-card p-4 shadow-sm">
      <h2 className="text-sm font-semibold">Recent Activity &amp; Notifications</h2>

      <ul className="mt-3 max-h-64 space-y-3 overflow-y-auto">
        {items.map((a) => {
          const { icon: Icon, color } = activityStyle[a.type];

          return (
            <li key={a.id} className="flex items-start gap-3">
              <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${color}`}>
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm">{a.text}</p>
                <p className="text-xs text-muted-foreground">{a.time}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </article>
  );
}

const tone: Record<AttentionItem["tone"], string> = {
  warn: "bg-orange-100",
  info: "bg-blue-100",
  notice: "bg-amber-100",
};

export function NeedsAttention({ items }: { items: AttentionItem[] }) {
  return (
    <Panel title="Needs your attention" action={`${items.length} items`}>
      <ul>
        {items.map((i) => (
          <li key={i.id} className="flex items-center gap-3 border-t py-2.5 first:border-t-0 first:pt-0">
            <span className={`flex size-8 min-w-8 items-center justify-center rounded-lg text-sm font-bold ${tone[i.tone]}`}>
              {i.count}
            </span>
            <span className="flex-1 text-sm">{i.text}</span>
            <a href="#" className="text-sm font-semibold text-accent underline-offset-2 hover:underline">
              Review
            </a>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function UpcomingEvents({ items }: { items: EventItem[] }) {
  return (
    <Panel title="Upcoming" action="Next 3 weeks">
      <ul className="space-y-3.5">
        {items.map((e) => (
          <li key={e.id} className="flex items-center gap-3">
            <div className="w-11 rounded-lg bg-navy-800 py-1 text-center text-white">
              <div className="text-[10px] uppercase text-orange-300">{e.month}</div>
              <div className="text-base font-bold leading-none">{e.day}</div>
            </div>
            <div>
              <p className="text-sm font-semibold">{e.title}</p>
              <p className="text-xs text-muted-foreground">{e.meta}</p>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

const level = ["bg-blue-100", "bg-blue-300", "bg-blue-500", "bg-blue-700"];
const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function AttendanceHeatmap({ grid }: { grid: number[][] }) {
  return (
    <Panel title="Attendance by class" action="This week">
      <div className="grid grid-cols-[18px_repeat(6,1fr)] gap-[3px]">
        <div />
        {days.map((d) => (
          <div key={d} className="text-center text-[11px] text-muted-foreground">
            {d}
          </div>
        ))}
        {grid.map((row, i) => (
          <Fragment key={i}>
            <div className="self-center text-[11px] text-muted-foreground">{i + 1}</div>
            {row.map((v, j) => (
              <div key={j} className={`h-3 rounded-[3px] ${level[v]}`} title={`Class ${i + 1}, ${days[j]}`} />
            ))}
          </Fragment>
        ))}
      </div>
    </Panel>
  );
}
