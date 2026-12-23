import { Fragment } from "react";
import { Panel } from "@/components/molecules/panel";
import type { Activity, AttentionItem, EventItem } from "@/features/dashboard/types/dashboard.types";

const dot: Record<Activity["type"], string> = {
  admission: "bg-blue-600",
  payment: "bg-emerald-600",
  attendance: "bg-violet-600",
  announcement: "bg-orange-600",
  event: "bg-sky-600",
};

export function RecentActivity({ items }: { items: Activity[] }) {
  return (
    <Panel title="Recent activity" action="View all">
      <ul className="space-y-3.5">
        {items.map((a) => (
          <li key={a.id} className="flex items-baseline gap-2.5 text-sm">
            <span className={`size-2 shrink-0 rounded-full ${dot[a.type]}`} />
            <span className="flex-1">{a.text}</span>
            <span className="text-xs text-muted-foreground">{a.time}</span>
          </li>
        ))}
      </ul>
    </Panel>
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
