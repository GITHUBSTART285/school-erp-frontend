"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Archive,
  ArrowUpRight,
  Eye,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  SearchX,
  UserCheck,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/atoms/avatar";
import { Badge } from "@/components/atoms/badge";
import { Button, buttonVariants } from "@/components/atoms/button";
import { Card } from "@/components/atoms/card";
import { OverviewStat } from "@/components/molecules/overview-stat";
import { TableEmptyState } from "@/components/molecules/table-empty-state";
import { TablePagination } from "@/components/molecules/table-pagination";
import { Input } from "@/components/atoms/input";
import { useCurrentUser } from "@/hooks/use-permission";
import { useUrlQuerySync } from "@/hooks/use-url-query-sync";
import { getInitials } from "@/lib/format";
import { canAccessRoute } from "@/lib/rbac";
import {
  canManageStudentBranch,
  resolveStudentBranch,
} from "@/lib/student-access";
import { cn } from "@/lib/utils";
import { CLASS_NAMES, DEMO_BRANCHES } from "@/schemas/students/student.schema";
import type { StudentPage } from "@/types/students/student-service.types";
import type { Student, StudentBranch } from "@/types/students/student.types";
import { DeleteStudentDialog } from "./delete-student-dialog";
import { PromoteStudentsDialog } from "./promote-students-dialog";
import { StudentFormDialog } from "./student-form-dialog";

export function StudentsManager({ data }: { data: StudentPage }) {
  const user = useCurrentUser();
  const canViewRegisters = canAccessRoute(user, "/students/registers");
  const canManageAnyBranch = DEMO_BRANCHES.some((branch) =>
    canManageStudentBranch(user, branch),
  );
  const { params, currentQ, q, setQ, navPending, updateParams, resetSearch } =
    useUrlQuerySync();

  const currentClass = params.get("class") ?? "all";
  const rawBranch = params.get("branch");
  const currentBranch =
    rawBranch && DEMO_BRANCHES.includes(rawBranch as StudentBranch)
      ? rawBranch
      : "all";

  const [dialogOpen, setDialogOpen] = useState(false);
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [deleting, setDeleting] = useState<Student | null>(null);

  function openAdd() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(s: Student) {
    setEditing(s);
    setDialogOpen(true);
  }

  function clearFilters() {
    resetSearch({ class: null, branch: null });
  }

  const hasFilters =
    currentQ.trim() !== "" || currentClass !== "all" || currentBranch !== "all";
  const activeOnPage = data.items.filter(
    (s) => !s.withdrawnAt && s.status === "active",
  ).length;
  const inactiveOnPage = data.items.filter(
    (s) => !s.withdrawnAt && s.status === "inactive",
  ).length;

  const totalPages = Math.max(1, data.totalPages);
  const currentPage = Math.min(Math.max(1, data.page), totalPages);
  const from = data.total === 0 ? 0 : (currentPage - 1) * data.pageSize + 1;
  const to = data.total === 0 ? 0 : Math.min(currentPage * data.pageSize, data.total);

  return (
    <div className="space-y-component">
      <section
        aria-label="Student overview"
        className="grid grid-cols-1 gap-3 sm:grid-cols-3"
      >
        <OverviewStat
          label={hasFilters ? "Matching students" : "Total students"}
          value={data.total.toLocaleString("en-IN")}
          icon={Users}
          iconClassName="bg-primary/10 text-primary ring-primary/15"
        />
        <OverviewStat
          label="Active (this page)"
          value={activeOnPage.toLocaleString("en-IN")}
          icon={UserCheck}
          iconClassName="bg-success/10 text-success ring-success/20"
        />
        <OverviewStat
          label="Inactive (this page)"
          value={inactiveOnPage.toLocaleString("en-IN")}
          icon={UserMinus}
          iconClassName="bg-destructive/10 text-destructive ring-destructive/20"
        />
      </section>

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-col gap-3 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              Student Directory
            </h2>
            <Badge
              variant="secondary"
              className="rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums"
            >
              {data.total.toLocaleString("en-IN")}{" "}
              {data.total === 1 ? "record" : "records"}
            </Badge>
            {currentBranch !== "all" ? (
              <Badge
                variant="outline"
                className="rounded-md px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
              >
                {currentBranch}
              </Badge>
            ) : null}
            {currentClass !== "all" ? (
              <Badge
                variant="outline"
                className="rounded-md px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
              >
                {currentClass}
              </Badge>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {canViewRegisters ? (
              <Link
                href="/students/registers"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "h-9 px-3.5",
                )}
              >
                <FileSpreadsheet aria-hidden="true" />
                Registers
              </Link>
            ) : null}
            {canManageAnyBranch ? (
              <>
                <Link
                  href="/students/archived"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "h-9 px-3.5",
                  )}
                >
                  <Archive aria-hidden="true" />
                  Archived
                </Link>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPromoteOpen(true)}
                  className="h-9 px-3.5"
                >
                  <ArrowUpRight aria-hidden="true" />
                  Promote students
                </Button>
                <Button onClick={openAdd} size="sm" className="h-9 px-3.5">
                  <Plus aria-hidden="true" />
                  Add student
                </Button>
              </>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col gap-2.5 border-b bg-muted/30 px-4 py-2.5 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1 sm:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name, adm. no, guardian, phone..."
              aria-label="Search students"
              className={cn("h-9 bg-card pl-9", q ? "pr-8" : "pr-3")}
            />
            {q ? (
              <button
                type="button"
                onClick={() => resetSearch()}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={currentBranch}
              onChange={(e) => updateParams({ branch: e.target.value, page: null })}
              aria-label="Filter by branch"
              className="h-9 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-40"
            >
              <option value="all">All branches</option>
              {DEMO_BRANCHES.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <select
              value={currentClass}
              onChange={(e) => updateParams({ class: e.target.value, page: null })}
              aria-label="Filter by class"
              className="h-9 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-40"
            >
              <option value="all">All classes</option>
              {CLASS_NAMES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            {hasFilters ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="h-9 shrink-0 text-muted-foreground hover:text-foreground"
              >
                Clear
              </Button>
            ) : null}
          </div>
        </div>

        <div className={cn("overflow-x-auto transition-opacity", navPending && "opacity-60")}>
          <table aria-label="Students list" className="w-full text-left text-sm">
            <thead className="bg-muted/60">
              <tr className="border-b text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {["Adm. No", "Roll No", "Name", "Branch", "Class", "Gender", "Guardian", "Phone", "Status"].map((h) => (
                  <th key={h} scope="col" className="whitespace-nowrap px-4 py-2.5">
                    {h}
                  </th>
                ))}
                <th scope="col" className="whitespace-nowrap px-4 py-2.5 text-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.items.length === 0 ? (
                <TableEmptyState
                  colSpan={10}
                  icon={hasFilters ? SearchX : Users}
                  title={
                    hasFilters ? "No matching students" : "No students found"
                  }
                  description={
                    hasFilters
                      ? "No students match your current search or filters."
                      : "Use the Add student button above to create the first record."
                  }
                  action={
                    hasFilters ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={clearFilters}
                        className="mt-1 h-9 px-4"
                      >
                        Clear filters
                      </Button>
                    ) : null
                  }
                />
              ) : (
                data.items.map((s) => {
                  const isWithdrawn = Boolean(s.withdrawnAt);
                  const isActive = s.status === "active";
                  const canManageRow = canManageStudentBranch(
                    user,
                    resolveStudentBranch(s.branch),
                  );
                  const primaryGuardian = s.guardians[0];
                  const extraGuardians = Math.max(0, s.guardians.length - 1);

                  return (
                    <tr
                      key={s.id}
                      className="transition-colors hover:bg-muted/40"
                    >
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                          {s.admissionNo}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-foreground">
                        {s.rollNumber}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <Avatar className="size-8 shrink-0">
                            <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                              {getInitials(s.name, "ST")}
                            </AvatarFallback>
                          </Avatar>
                          <Link
                            href={`/students/${encodeURIComponent(s.id)}`}
                            className="font-medium text-link underline-offset-2 hover:text-link-hover hover:underline"
                          >
                            {s.name}
                          </Link>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                        {s.branch ?? DEMO_BRANCHES[0]}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <span className="rounded-md border bg-secondary/60 px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                          {s.className}-{s.section}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                        {s.gender}
                      </td>
                      <td className="px-4 py-2.5 text-foreground">
                        <span>{primaryGuardian?.name ?? "—"}</span>
                        {extraGuardians > 0 ? (
                          <span className="ml-1.5 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
                            +{extraGuardians}
                          </span>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-muted-foreground">
                        {primaryGuardian?.phone ?? "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <Badge
                          className={cn(
                            "gap-1.5 font-semibold",
                            isWithdrawn
                              ? "bg-warning/10 text-warning"
                              : isActive
                                ? "bg-success/10 text-success"
                                : "bg-destructive/10 text-destructive",
                          )}
                        >
                          <span
                            className={cn(
                              "size-1.5 rounded-full",
                              isWithdrawn
                                ? "bg-warning"
                                : isActive
                                  ? "bg-success"
                                  : "bg-destructive",
                            )}
                            aria-hidden="true"
                          />
                          {isWithdrawn ? "Withdrawn" : isActive ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <div className="flex items-center justify-end gap-0.5">
                          <Link
                            href={`/students/${encodeURIComponent(s.id)}`}
                            aria-label={`View ${s.name}`}
                            className={cn(
                              buttonVariants({ variant: "ghost", size: "icon-sm" }),
                              "text-muted-foreground hover:text-foreground",
                            )}
                          >
                            <Eye aria-hidden="true" />
                          </Link>
                          {canManageRow && !isWithdrawn ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => openEdit(s)}
                              aria-label={`Edit ${s.name}`}
                              className="text-muted-foreground hover:text-foreground"
                            >
                              <Pencil aria-hidden="true" />
                            </Button>
                          ) : null}
                          {canManageRow && isWithdrawn ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => setDeleting(s)}
                              aria-label={`Archive ${s.name}`}
                              className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            >
                              <Archive aria-hidden="true" />
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-2.5 border-t bg-muted/20 px-4 py-2.5 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p aria-live="polite" className="text-xs sm:text-sm">
            {data.total === 0 ? (
              hasFilters ? (
                "0 matching students"
              ) : (
                "No students to display"
              )
            ) : (
              <>
                Showing <span className="font-medium text-foreground">{from}</span>–
                <span className="font-medium text-foreground">{to}</span> of{" "}
                <span className="font-medium text-foreground">
                  {data.total.toLocaleString("en-IN")}
                </span>{" "}
                {data.total === 1 ? "student" : "students"}
              </>
            )}
          </p>
          {data.total > 0 ? (
            <TablePagination
              page={currentPage}
              totalPages={totalPages}
              disabled={navPending}
              onPageChange={(nextPage) =>
                updateParams({ page: String(nextPage) })
              }
            />
          ) : null}
        </div>
      </Card>

      {dialogOpen && canManageAnyBranch ? (
        <StudentFormDialog
          key={editing?.id ?? "new"}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          student={editing}
        />
      ) : null}

      {deleting &&
      Boolean(deleting.withdrawnAt) &&
      canManageStudentBranch(user, resolveStudentBranch(deleting.branch)) ? (
        <DeleteStudentDialog
          key={deleting.id}
          open
          onOpenChange={(open) => {
            if (!open) setDeleting(null);
          }}
          student={deleting}
        />
      ) : null}

      {promoteOpen && canManageAnyBranch ? (
        <PromoteStudentsDialog
          open={promoteOpen}
          onOpenChange={setPromoteOpen}
        />
      ) : null}
    </div>
  );
}

