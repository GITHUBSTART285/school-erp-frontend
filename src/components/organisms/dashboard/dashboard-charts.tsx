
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
import type { DashboardCharts } from "@/types/dashboard/dashboard.types";

const GRID = "var(--border)";
const BLUE = "var(--info)";
const GREEN = "var(--success)";
const PURPLE = "var(--chart-1)";
const ORANGE = "var(--warning)";

const axis = {
  tickLine: false,
  axisLine: false,
  fontSize: 12,
  stroke: "var(--muted-foreground)",
} as const;

const tooltipProps = {
  contentStyle: {
    backgroundColor: "var(--popover)",
    borderColor: "var(--border)",
    color: "var(--popover-foreground)",
    borderRadius: "var(--radius)",
  },
  labelStyle: {
    color: "var(--popover-foreground)",
  },
};

function Chart({
  label,
  children,
}: {
  label?: string;
  children: React.ReactElement;
}) {
  return (
    <div
      className="h-56 min-w-0"
      role={label ? "img" : undefined}
      aria-label={label}
    >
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
  label?: string;
  summaryItems?: string[];
  yDomain?: [number, number];
  unit?: string;
  yWidth?: number;
};

function AreaPanel({
  title,
  action,
  data,
  xKey,
  name,
  color,
  id,
  label,
  summaryItems,
  yDomain,
  unit,
  yWidth = 32,
}: AreaPanelProps) {
  return (
    <Panel title={title} action={action}>
      <Chart label={label}>
        <AreaChart data={data}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.25} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>

          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke={GRID}
          />
          <XAxis dataKey={xKey} {...axis} />
          <YAxis domain={yDomain} unit={unit} width={yWidth} {...axis} />
          <Tooltip {...tooltipProps} />

          <Area
            type="monotone"
            dataKey="value"
            name={name}
            stroke={color}
            strokeWidth={2.5}
            fill={`url(#${id})`}
            dot={false}
            activeDot={{ r: 5 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </Chart>
      {summaryItems && summaryItems.length > 0 ? (
        <ul className="sr-only">
          {summaryItems.map((text, index) => (
            <li key={index}>{text}</li>
          ))}
        </ul>
      ) : null}
    </Panel>
  );
}

function EmptyChartState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div
      role="status"
      className="flex h-56 flex-col items-center justify-center gap-1 rounded-lg border border-dashed bg-muted/20 px-4 text-center"
    >
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
        {description}
      </p>
    </div>
  );
}

export function TrendCharts({ data }: { data: DashboardCharts }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {data.attendance.length === 0 ? (
        <Panel title="Attendance trend" action="DEMO DATA · This week">
          <EmptyChartState
            title="No attendance trend data"
            description="Attendance trend figures are not available yet for the selected period."
          />
        </Panel>
      ) : (
        <AreaPanel
          title="Attendance trend"
          action="DEMO DATA · This week"
          data={data.attendance}
          xKey="day"
          name="Present"
          color={GREEN}
          id="attendance-trend"
          label="Attendance trend area chart"
          summaryItems={data.attendance.map(
            (item) => `${item.day}: ${item.value}% present`,
          )}
          yDomain={[0, 100]}
          unit="%"
          yWidth={42}
        />
      )}

      <Panel title="Fee collection" action="DEMO DATA · Monthly ₹">
        {data.fees.length === 0 ? (
          <EmptyChartState
            title="No fee collection data"
            description="Monthly fee collection figures are not available yet."
          />
        ) : (
          <>
            <Chart label="Monthly fee collection bar chart">
              <BarChart data={data.fees}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke={GRID}
                />
                <XAxis dataKey="month" {...axis} />
                <YAxis width={42} {...axis} />
                <Tooltip {...tooltipProps} />
                <Bar
                  dataKey="amount"
                  name="Fee collection (₹ lakh)"
                  fill={BLUE}
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </Chart>
            <ul className="sr-only">
              {data.fees.map((item) => (
                <li key={item.month}>
                  {item.month}: ₹{item.amount} lakh
                </li>
              ))}
            </ul>
          </>
        )}
      </Panel>
    </div>
  );
}

export function BranchComparison({
  data,
}: {
  data: DashboardCharts["branchComparison"];
}) {
  const hasRealMetrics = data.some(
    (item) =>
      item.students !== null ||
      item.attendance !== null ||
      item.feeCollection !== null,
  );

  return (
    <Panel title="Branch comparison" action="Backend metrics pending">
      {data.length === 0 ? (
        <EmptyChartState
          title="No branches found"
          description="Create branches in Branch Management to compare performance across your organization."
        />
      ) : !hasRealMetrics ? (
        <div
          role="status"
          className="flex min-h-56 flex-col justify-between gap-3 rounded-lg border border-dashed bg-muted/20 p-4"
        >
          <div className="space-y-1">
            <p className="text-sm font-medium text-foreground">
              Per-branch comparison metrics unavailable
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Real organization branches are listed below without fabricated student, attendance, or fee numbers. Metrics will populate after backend API integration.
            </p>
          </div>
          <ul className="divide-y divide-border rounded-lg border bg-card">
            {data.map((branch) => (
              <li
                key={branch.branchId}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-medium text-foreground">
                    {branch.branchName}
                  </span>
                  {branch.branchCode ? (
                    <span className="ml-2 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                      {branch.branchCode}
                    </span>
                  ) : null}
                </div>
                <span className="text-muted-foreground">
                  {branch.isActive === false ? "Inactive · " : ""}
                  Metrics unavailable
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <>
          <Chart label="Branch comparison bar chart">
            <BarChart data={data}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke={GRID}
              />
              <XAxis dataKey="branchName" {...axis} />
              <YAxis width={42} {...axis} />
              <Tooltip {...tooltipProps} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              <Bar
                dataKey="students"
                name="Students"
                fill={BLUE}
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
              <Bar
                dataKey="attendance"
                name="Attendance %"
                fill={GREEN}
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </Chart>
          <ul className="sr-only">
            {data.map((branch) => (
              <li key={branch.branchId}>
                {branch.branchName}: {branch.students ?? "N/A"} students,{" "}
                {branch.attendance ?? "N/A"}% attendance
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

export function AdmissionsFunnel({
  data,
}: {
  data: DashboardCharts["admissionsFunnel"];
}) {
  const hasEnquiries = data.some((item) => item.count > 0);

  return (
    <Panel title="Admission conversion funnel" action="Current cycle">
      {!hasEnquiries ? (
        <div className="flex h-56 flex-col items-center justify-center gap-1 text-center">
          <p className="text-sm font-medium text-foreground">
            No enquiries yet
          </p>
          <p className="text-xs text-muted-foreground">
            Add an admission enquiry to see conversion funnel counts.
          </p>
        </div>
      ) : (
        <>
          <Chart label="Admission conversion funnel bar chart">
            <BarChart data={data} layout="vertical" margin={{ left: 12, right: 16 }}>
              <CartesianGrid
                strokeDasharray="3 3"
                horizontal={false}
                stroke={GRID}
              />
              <XAxis type="number" allowDecimals={false} {...axis} />
              <YAxis
                type="category"
                dataKey="stage"
                width={118}
                {...axis}
              />
              <Tooltip {...tooltipProps} />
              <Bar
                dataKey="count"
                name="Enquiries"
                fill={PURPLE}
                radius={[0, 6, 6, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </Chart>
          <ul className="sr-only">
            {data.map((item) => (
              <li key={item.stage}>
                {item.stage}: {item.count} enquiries
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

export function FinanceCashflow({
  data,
}: {
  data: DashboardCharts["financeCashflow"];
}) {
  return (
    <Panel title="Fee vs. expense cashflow" action="DEMO DATA · Monthly ₹">
      {data.length === 0 ? (
        <EmptyChartState
          title="No cashflow data"
          description="Monthly fee collection vs. expense figures are not available yet."
        />
      ) : (
        <>
          <Chart label="Monthly fee versus expense cashflow bar chart">
            <BarChart data={data}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke={GRID}
              />
              <XAxis dataKey="month" {...axis} />
              <YAxis
                width={55}
                tickFormatter={(value: number) =>
                  value >= 100000
                    ? `₹${(value / 100000).toFixed(1)}L`
                    : `₹${value}`
                }
                {...axis}
              />
              <Tooltip
                {...tooltipProps}
                formatter={(value) =>
                  `₹${Number(value).toLocaleString("en-IN")}`
                }
              />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              <Bar
                dataKey="income"
                name="Fee collection"
                fill={GREEN}
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
              <Bar
                dataKey="expenses"
                name="Expenses"
                fill={ORANGE}
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </Chart>
          <ul className="sr-only">
            {data.map((item) => (
              <li key={item.month}>
                {item.month}: fee collection ₹
                {item.income.toLocaleString("en-IN")}, expenses ₹
                {item.expenses.toLocaleString("en-IN")}
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

export function ClassDistribution({
  data,
}: {
  data: DashboardCharts["classes"];
}) {
  return (
    <Panel title="Class distribution" action="DEMO DATA · By level">
      <div className="flex items-center gap-4">
        <div
          className="size-36 shrink-0"
          role="img"
          aria-label="Class distribution pie chart"
        >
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
                {data.map((item) => (
                  <Cell key={item.name} fill={item.color} />
                ))}
              </Pie>
              <Tooltip {...tooltipProps} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <ul className="space-y-2 text-sm">
          {data.map((item) => (
            <li key={item.name} className="flex items-center gap-2">
              <span
                className="size-2.5 rounded-sm"
                style={{ background: item.color }}
                aria-hidden="true"
              />
              {item.name} · {item.value}%
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}

export function ExamPerformance({
  data,
}: {
  data: DashboardCharts["exams"];
}) {
  return (
    <Panel title="Exam performance" action="DEMO DATA · Current term">
      {data.length === 0 ? (
        <EmptyChartState
          title="No exam performance data"
          description="Class-wise examination results are not available yet for the selected term."
        />
      ) : (
        <>
          <Chart label="Exam performance bar chart">
            <BarChart data={data}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke={GRID}
              />
              <XAxis dataKey="name" {...axis} />
              <YAxis domain={[0, 100]} width={42} {...axis} />
              <Tooltip {...tooltipProps} />
              <Legend iconType="square" wrapperStyle={{ fontSize: 12 }} />
              <Bar
                dataKey="appeared"
                name="Appeared"
                fill={BLUE}
                radius={[3, 3, 0, 0]}
                isAnimationActive={false}
              />
              <Bar
                dataKey="pass"
                name="Pass %"
                fill={GREEN}
                radius={[3, 3, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </Chart>
          <ul className="sr-only">
            {data.map((item) => (
              <li key={item.name}>
                {item.name}: {item.appeared} appeared, {item.pass}% pass
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}
