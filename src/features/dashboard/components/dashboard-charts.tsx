"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Panel } from "@/components/molecules/panel";
import type { DashboardCharts } from "@/features/dashboard/types/dashboard.types";

const GRID = "#eee9de";
const BLUE = "#2f5bd8";
const GREEN = "#059669";
const axis = { tickLine: false, axisLine: false, fontSize: 12, stroke: "#4f5a6e" } as const;

function Chart({ children }: { children: React.ReactElement }) {
  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}

type AreaPanelProps = {
  title: string;
  action: string;
  data: object[];
  xKey: string;
  name: string;
  color: string;
  id: string;
  yDomain?: [number, number];
  unit?: string;
  yWidth?: number;
};

function AreaPanel({ title, action, data, xKey, name, color, id, yDomain, unit, yWidth = 32 }: AreaPanelProps) {
  return (
    <Panel title={title} action={action}>
      <Chart>
        <AreaChart data={data}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.25} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={GRID} />
          <XAxis dataKey={xKey} {...axis} />
          <YAxis domain={yDomain} unit={unit} width={yWidth} {...axis} />
          <Tooltip />
          <Area
            type="monotone"
            dataKey="value"
            name={name}
            stroke={color}
            strokeWidth={2.5}
            fill={`url(#${id})`}
            dot
            isAnimationActive={false}
          />
        </AreaChart>
      </Chart>
    </Panel>
  );
}

export function TrendCharts({ data }: { data: DashboardCharts }) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <AreaPanel
        title="Admissions trend"
        action="This year"
        data={data.admissions}
        xKey="month"
        name="Admissions"
        color={BLUE}
        id="adm"
      />
      <AreaPanel
        title="Attendance trend"
        action="This week"
        data={data.attendance}
        xKey="day"
        name="Present %"
        color={GREEN}
        id="att"
        yDomain={[60, 100]}
        unit="%"
        yWidth={36}
      />
      <Panel title="Fee collection" action="â‚¹ lakh">
        <Chart>
          <BarChart data={data.fees}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={GRID} />
            <XAxis dataKey="month" {...axis} />
            <YAxis width={28} {...axis} />
            <Tooltip />
            <Bar dataKey="amount" name="â‚¹ lakh" fill={BLUE} radius={[6, 6, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </Chart>
      </Panel>
    </div>
  );
}

export function ClassDistribution({ data }: { data: DashboardCharts["classes"] }) {
  return (
    <Panel title="Class distribution" action="By level">
      <div className="flex items-center gap-4">
        <div className="size-36 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius={38}
                outerRadius={64}
                paddingAngle={2}
                isAnimationActive={false}
              >
                {data.map((c) => (
                  <Cell key={c.name} fill={c.color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <ul className="space-y-2 text-sm">
          {data.map((c) => (
            <li key={c.name} className="flex items-center gap-2">
              <span className="size-2.5 rounded-sm" style={{ background: c.color }} />
              {c.name} Â· {c.value}%
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}

export function ExamPerformance({ data }: { data: DashboardCharts["exams"] }) {
  return (
    <Panel title="Exam performance" action="Current term">
      <Chart>
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={GRID} />
          <XAxis dataKey="name" {...axis} />
          <YAxis domain={[0, 100]} width={32} {...axis} />
          <Tooltip />
          <Legend iconType="square" wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="appeared" name="Appeared" fill={BLUE} radius={[3, 3, 0, 0]} isAnimationActive={false} />
          <Bar dataKey="pass" name="Pass %" fill={GREEN} radius={[3, 3, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </Chart>
    </Panel>
  );
}
