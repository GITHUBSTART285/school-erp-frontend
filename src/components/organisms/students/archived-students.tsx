"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, ArrowLeft, RotateCcw, Search, SearchX, X } from "lucide-react";

import { restoreStudentAction } from "@/app/(dashboard)/students/actions";
import { Avatar, AvatarFallback } from "@/components/atoms/avatar";
import { Badge } from "@/components/atoms/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/atoms/breadcrumb";
import { Button, buttonVariants } from "@/components/atoms/button";
import { Card } from "@/components/atoms/card";
import { Input } from "@/components/atoms/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/molecules/dialog";
import { cn } from "@/lib/utils";
import { DEMO_BRANCHES } from "@/schemas/students/student.schema";
import type { Student } from "@/types/students/student.types";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatArchivedDate(iso?: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function ArchivedStudents({ students }: { students: Student[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [restoring, setRestoring] = useState<Student | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const restoringRef = useRef(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return students;
    return students.filter((student) => {
      const fields = [
        student.name,
        student.admissionNo,
        student.branch ?? DEMO_BRANCHES[0],
        ...student.guardians.flatMap((g) => [g.name, g.phone]),
      ];
      return fields.some((value) => value.toLowerCase().includes(q));
    });
  }, [students, query]);

  const hasFilter = query.trim() !== "";

  function handleRestoreOpenChange(nextOpen: boolean) {
    if (!nextOpen && (pending || restoringRef.current)) return;
    if (!nextOpen) {
      setRestoring(null);
      setError(null);
    }
  }

  function handleConfirmRestore() {
    if (!restoring || restoringRef.current) return;
    restoringRef.current = true;
    setError(null);
    const id = restoring.id;

    startTransition(async () => {
      try {
        const res = await restoreStudentAction(id);
        if (res.ok) {
          setRestoring(null);
          router.refresh();
          return;
        }
        setError(res.message);
      } catch {
        setError("Could not restore student. Please try again.");
      } finally {
        restoringRef.current = false;
      }
    });
  }

  return (
    <div className="space-y-component">
      <div className="flex flex-wrap items-center justify-between gap-3">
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
              <BreadcrumbPage>Archived</BreadcrumbPage>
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

      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          Archived Students
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Soft-deleted withdrawn student records with preserved history. Restoring returns a record as Withdrawn without reactivating its login account.
        </p>
      </div>

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-col gap-3 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              Archive
            </h2>
            <Badge
              variant="secondary"
              className="rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums"
            >
              {students.length.toLocaleString("en-IN")}{" "}
              {students.length === 1 ? "record" : "records"}
            </Badge>
          </div>
        </div>

        <div className="border-b bg-muted/30 px-4 py-2.5">
          <div className="relative min-w-0 sm:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name, adm. no, branch, guardian..."
              aria-label="Search archived students"
              className={cn("h-9 bg-card pl-9", query ? "pr-8" : "pr-3")}
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table
            aria-label="Archived students list"
            className="w-full text-left text-sm"
          >
            <thead className="bg-muted/60">
              <tr className="border-b text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {[
                  "Adm. No",
                  "Roll No",
                  "Name",
                  "Branch",
                  "Class",
                  "Withdrawn",
                  "Archived",
                  "Status",
                ].map((header) => (
                  <th
                    key={header}
                    scope="col"
                    className="whitespace-nowrap px-4 py-2.5"
                  >
                    {header}
                  </th>
                ))}
                <th
                  scope="col"
                  className="whitespace-nowrap px-4 py-2.5 text-right"
                >
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center">
                    <div className="mx-auto flex max-w-xs flex-col items-center gap-2.5">
                      <span className="flex size-11 items-center justify-center rounded-xl border border-border bg-muted/60 text-muted-foreground">
                        {hasFilter ? (
                          <SearchX className="size-5" aria-hidden="true" />
                        ) : (
                          <Archive className="size-5" aria-hidden="true" />
                        )}
                      </span>
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-foreground">
                          {hasFilter
                            ? "No matching archived students"
                            : "No archived students"}
                        </p>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {hasFilter
                            ? "No archived students match your current search."
                            : "Withdrawn students that are archived will appear here with their historical records preserved."}
                        </p>
                      </div>
                      {hasFilter ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setQuery("")}
                          className="mt-1 h-9 px-4"
                        >
                          Clear search
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((student) => (
                  <tr
                    key={student.id}
                    className="transition-colors hover:bg-muted/40"
                  >
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                        {student.admissionNo}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-foreground">
                      {student.rollNumber}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <Avatar className="size-8 shrink-0">
                          <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                            {getInitials(student.name)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="font-medium text-foreground">
                          {student.name}
                        </span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                      {student.branch ?? DEMO_BRANCHES[0]}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <span className="rounded-md border bg-secondary/60 px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                        {student.className}-{student.section}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-muted-foreground">
                      {student.withdrawnAt ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-muted-foreground">
                      {formatArchivedDate(student.deletedAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <Badge className="gap-1.5 bg-warning/10 font-semibold text-warning">
                        <span
                          className="size-1.5 rounded-full bg-warning"
                          aria-hidden="true"
                        />
                        {student.withdrawnAt ? "Withdrawn" : "Archived"}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setError(null);
                          setRestoring(student);
                        }}
                        aria-label={`Restore ${student.name}`}
                      >
                        <RotateCcw aria-hidden="true" />
                        Restore
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {restoring ? (
        <Dialog open onOpenChange={handleRestoreOpenChange}>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Restore student</DialogTitle>
              <DialogDescription>
                Restore{" "}
                <span className="font-semibold text-foreground">
                  {restoring.name}
                </span>{" "}
                ({restoring.admissionNo}) to the Students directory? Historical data and Withdrawn status will be preserved, and any linked STUDENT login account will remain inactive.
              </DialogDescription>
            </DialogHeader>

            {error ? (
              <p
                role="alert"
                className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {error}
              </p>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleRestoreOpenChange(false)}
                disabled={pending}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleConfirmRestore}
                disabled={pending}
              >
                <RotateCcw aria-hidden="true" />
                {pending ? "Restoring..." : "Restore student"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}
