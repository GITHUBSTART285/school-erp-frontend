"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowLeft, Download, FileSpreadsheet, Printer } from "lucide-react";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/atoms/breadcrumb";
import { Button, buttonVariants } from "@/components/atoms/button";
import { Card, CardContent } from "@/components/atoms/card";
import { cn } from "@/lib/utils";
import {
  CLASS_NAMES,
  DEMO_BRANCHES,
  STUDENT_CATEGORIES,
  studentSchema,
} from "@/features/students/schemas/student.schema";
import type {
  RegisterCategoryKey,
  RegisterGender,
  StudentRegisterRow,
} from "@/features/students/services/students.service";
import type { StudentBranch } from "@/features/students/types/student.types";

const GENDERS = studentSchema.shape.gender.options;
const CATEGORY_KEYS: readonly RegisterCategoryKey[] = [
  ...STUDENT_CATEGORIES,
  "Not set",
];

const subscribe = () => () => {};
const getDateSnapshot = () =>
  new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date());
const getServerDateSnapshot = () => "";

function escapeCsvCell(value: string | number): string {
  let text = String(value);
  // Protect Excel/Sheets against CSV formula injection.
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text) || text.startsWith("'")) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function computeTotals(rows: StudentRegisterRow[]) {
  const genders = {} as Record<RegisterGender, number>;
  for (const gender of GENDERS) {
    genders[gender] = 0;
  }
  const categories = {} as Record<RegisterCategoryKey, number>;
  for (const category of CATEGORY_KEYS) {
    categories[category] = 0;
  }

  let total = 0;
  for (const row of rows) {
    total += row.total;
    for (const gender of GENDERS) {
      genders[gender] += row.genders[gender] ?? 0;
    }
    for (const category of CATEGORY_KEYS) {
      categories[category] += row.categories[category] ?? 0;
    }
  }

  return { total, genders, categories };
}

export function StudentRegisters({
  registersByBranch,
}: {
  registersByBranch: Record<"all" | StudentBranch, StudentRegisterRow[]>;
}) {
  const [selectedBranch, setSelectedBranch] = useState<"all" | StudentBranch>("all");
  const [selectedClass, setSelectedClass] = useState<string>("all");
  const printedDate = useSyncExternalStore(
    subscribe,
    getDateSnapshot,
    getServerDateSnapshot,
  );

  const rows = registersByBranch[selectedBranch];
  const branchLabel =
    selectedBranch === "all" ? "All branches" : selectedBranch;
  const hasFilters = selectedBranch !== "all" || selectedClass !== "all";

  const filteredRows = useMemo(
    () =>
      selectedClass === "all"
        ? rows
        : rows.filter((row) => row.className === selectedClass),
    [rows, selectedClass],
  );

  const totals = useMemo(() => computeTotals(filteredRows), [filteredRows]);

  function handleExportCsv() {
    const header = ["Class", "Section", "Total", ...GENDERS, ...CATEGORY_KEYS];
    const body = filteredRows.map((row) => [
      row.className,
      row.section,
      row.total,
      ...GENDERS.map((g) => row.genders[g] ?? 0),
      ...CATEGORY_KEYS.map((c) => row.categories[c] ?? 0),
    ]);
    const grandTotalRow = [
      "Grand Total",
      "",
      totals.total,
      ...GENDERS.map((g) => totals.genders[g]),
      ...CATEGORY_KEYS.map((c) => totals.categories[c]),
    ];

    const csvLines = [header, ...body, grandTotalRow].map((line) =>
      line.map(escapeCsvCell).join(","),
    );
    const csvContent = `\uFEFF${csvLines.join("\r\n")}`;
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    const branchSlug =
      selectedBranch === "all"
        ? "all-branches"
        : selectedBranch.toLowerCase().replace(/\s+/g, "-");
    const classSlug =
      selectedClass === "all"
        ? "all-classes"
        : selectedClass.toLowerCase().replace(/\s+/g, "-");
    anchor.href = url;
    anchor.download = `student-registers-${branchSlug}-${classSlug}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-component">
      <style media="print">{`
        @media print {
          header,
          [data-slot="sidebar"],
          [data-slot="sidebar-gap"],
          [data-slot="sidebar-container"] {
            display: none !important;
          }
          body {
            background: #ffffff !important;
            color: #000000 !important;
          }
        }
      `}</style>

      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href="/dashboard" />}>
                Dashboard
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href="/students" />}>
                Students
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Registers</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <Link
          href="/students"
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        >
          <ArrowLeft aria-hidden="true" />
          Back to Students
        </Link>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            Student Statutory Registers
            <span className="hidden print:inline"> — {branchLabel}</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground print:hidden">
            Class and section wise strength, gender, and category counts (active &amp; inactive; excludes archived and withdrawn).
          </p>
          <p className="mt-1 hidden text-xs text-muted-foreground print:block">
            Date: {printedDate || "—"} · {branchLabel} ·{" "}
            {selectedClass !== "all" ? selectedClass : "All classes"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <select
            value={selectedBranch}
            onChange={(event) =>
              setSelectedBranch(event.target.value as "all" | StudentBranch)
            }
            aria-label="Filter by branch"
            className="h-9 rounded-lg border border-input bg-card px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="all">All branches</option>
            {DEMO_BRANCHES.map((branch) => (
              <option key={branch} value={branch}>
                {branch}
              </option>
            ))}
          </select>

          <select
            value={selectedClass}
            onChange={(event) => setSelectedClass(event.target.value)}
            aria-label="Filter by class"
            className="h-9 rounded-lg border border-input bg-card px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="all">All classes</option>
            {CLASS_NAMES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={filteredRows.length === 0}
            className="h-9"
          >
            <Download aria-hidden="true" />
            Export CSV
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={() => window.print()}
            disabled={filteredRows.length === 0}
            className="h-9"
          >
            <Printer aria-hidden="true" />
            Print / Save as PDF
          </Button>
        </div>
      </div>

      {filteredRows.length === 0 ? (
        <Card className="py-0">
          <CardContent className="flex flex-col items-center gap-2.5 p-8 text-center">
            <span className="flex size-11 items-center justify-center rounded-xl border border-border bg-muted/60 text-muted-foreground">
              <FileSpreadsheet className="size-5" aria-hidden="true" />
            </span>
            <p className="text-sm font-semibold text-foreground">
              No register data available
            </p>
            <p className="text-xs text-muted-foreground">
              {hasFilters
                ? `No enrolled students found for ${branchLabel}${
                    selectedClass !== "all" ? ` · ${selectedClass}` : ""
                  }.`
                : "Add students to view strength, gender, and category registers."}
            </p>
            {hasFilters ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedBranch("all");
                  setSelectedClass("all");
                }}
                className="mt-1 print:hidden"
              >
                Show all records
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <Card className="gap-0 overflow-hidden py-0 print:rounded-none print:border-0 print:shadow-none">
          <div className="overflow-x-auto print:overflow-visible">
            <table
              aria-label="Student statutory registers"
              className="w-full text-left text-sm"
            >
              <thead className="bg-muted/60">
                <tr className="border-b text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th scope="col" className="whitespace-nowrap px-4 py-2.5">
                    Class
                  </th>
                  <th scope="col" className="whitespace-nowrap px-4 py-2.5">
                    Section
                  </th>
                  <th scope="col" className="whitespace-nowrap px-4 py-2.5 text-right">
                    Total Strength
                  </th>
                  {GENDERS.map((gender) => (
                    <th
                      key={gender}
                      scope="col"
                      className="whitespace-nowrap px-4 py-2.5 text-right"
                    >
                      {gender}
                    </th>
                  ))}
                  {CATEGORY_KEYS.map((category) => (
                    <th
                      key={category}
                      scope="col"
                      className="whitespace-nowrap px-4 py-2.5 text-right"
                    >
                      {category}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredRows.map((row) => (
                  <tr key={row.key} className="hover:bg-muted/40">
                    <td className="whitespace-nowrap px-4 py-2.5 font-medium text-foreground">
                      {row.className}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                      {row.section}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold tabular-nums text-foreground">
                      {row.total.toLocaleString("en-IN")}
                    </td>
                    {GENDERS.map((gender) => (
                      <td
                        key={gender}
                        className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-muted-foreground"
                      >
                        {(row.genders[gender] ?? 0).toLocaleString("en-IN")}
                      </td>
                    ))}
                    {CATEGORY_KEYS.map((category) => (
                      <td
                        key={category}
                        className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-muted-foreground"
                      >
                        {(row.categories[category] ?? 0).toLocaleString("en-IN")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-border bg-muted/40 font-semibold text-foreground">
                  <td colSpan={2} className="whitespace-nowrap px-4 py-3">
                    Grand Total
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                    {totals.total.toLocaleString("en-IN")}
                  </td>
                  {GENDERS.map((gender) => (
                    <td
                      key={gender}
                      className="whitespace-nowrap px-4 py-3 text-right tabular-nums"
                    >
                      {totals.genders[gender].toLocaleString("en-IN")}
                    </td>
                  ))}
                  {CATEGORY_KEYS.map((category) => (
                    <td
                      key={category}
                      className="whitespace-nowrap px-4 py-3 text-right tabular-nums"
                    >
                      {totals.categories[category].toLocaleString("en-IN")}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
