
import { Fragment } from "react";
import {
  Bell,
  CalendarCheck,
  CalendarDays,
  IndianRupee,
  UserPlus,
} from "lucide-react";
import { Panel } from "@/components/molecules/panel";
import { CLASS_NAMES } from "@/features/students/schemas/student.schema";
import type {
  Activity,
  AttentionItem,
  EventItem,
} from "@/features/dashboard/types/dashboard.types";

const activityStyle = {
  admission: { icon: UserPlus, color: "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300" },
  payment: { icon: IndianRupee, color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300" },
  attendance: { icon: CalendarCheck, color: "bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300" },
  announcement: { icon: Bell, color: "bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300" },
  event: { icon: CalendarDays, color: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300" },
};

export function RecentActivity({ items }: { items: Activity[] }) {
  return (
    <article className="flex h-[340px] min-w-0 flex-col rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex shrink-0 items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">
            Recent Activity &amp; Notifications
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Latest school updates and activities.
          </p>
        </div>
        <a href="/reports" className="shrink-0 text-xs font-semibold text-link hover:text-link-hover hover:underline">
          All Logs →
        </a>
      </div>

      <div className="mt-3 min-h-0 flex-1 overflow-y-auto overscroll-y-contain pr-2 [scrollbar-gutter:stable]">
        {items.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <p className="text-sm text-muted-foreground">
              No recent activities available.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {items.map((activity) => {
              const style = activityStyle[activity.type];
              const Icon = style.icon;

              return (
                <li key={activity.id} className="flex items-start gap-2.5 border-b pb-3 last:border-0">
                  <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${style.color}`}>
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-xs font-medium leading-5">{activity.text}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-muted-foreground">{activity.time}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase ${style.color}`}>
                        {activity.type}
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </article>
  );
}

const tone: Record<AttentionItem["tone"], string> = {
  warn: "bg-orange-100 dark:bg-orange-500/20 dark:text-orange-200",
  info: "bg-blue-100 dark:bg-blue-500/20 dark:text-blue-200",
  notice: "bg-amber-100 dark:bg-amber-500/20 dark:text-amber-200",
};

export function NeedsAttention({ items }: { items: AttentionItem[] }) {
  return (
    <Panel title="Needs your attention" action={`${items.length} items`}>
      <ul>
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-3 border-t py-2.5 first:border-t-0 first:pt-0">
            <span className={`flex size-8 min-w-8 items-center justify-center rounded-lg text-sm font-bold ${tone[item.tone]}`}>
              {item.count}
            </span>
            <span className="flex-1 text-sm">{item.text}</span>
            <a href="#" className="text-sm font-semibold text-link underline-offset-2 hover:text-link-hover hover:underline">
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
        {items.map((event) => (
          <li key={event.id} className="flex items-center gap-3">
            <div className="w-11 rounded-lg bg-navy-800 py-1 text-center text-white">
              <div className="text-[10px] uppercase text-orange-300">{event.month}</div>
              <div className="text-base font-bold leading-none">{event.day}</div>
            </div>
            <div>
              <p className="text-sm font-semibold">{event.title}</p>
              <p className="text-xs text-muted-foreground">{event.meta}</p>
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
      <div className="grid grid-cols-[44px_repeat(6,1fr)] gap-[3px]">
        <div />
        {days.map((day) => (
          <div key={day} className="text-center text-[11px] text-muted-foreground">{day}</div>
        ))}
        {grid.map((row, index) => {
          const className = CLASS_NAMES[index] ?? `Row ${index + 1}`;
          const label = className.startsWith("Class ")
            ? className.slice(6)
            : className;
          return (
            <Fragment key={className}>
              <div className="self-center truncate text-[10px] text-muted-foreground">{label}</div>
              {row.map((value, column) => (
                <div key={column} className={`h-3 rounded-[3px] ${level[value] ?? level[0]}`} title={`${className}, ${days[column] ?? "Day"}`} />
              ))}
            </Fragment>
          );
        })}
      </div>
    </Panel>
  );
}
