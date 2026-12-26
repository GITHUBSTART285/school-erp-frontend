"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowRight, Users } from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Checkbox } from "@/components/atoms/checkbox";
import { Label } from "@/components/atoms/label";
import { Separator } from "@/components/atoms/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  getPromotionCandidatesAction,
  promoteStudentsAction,
} from "@/app/(dashboard)/students/actions";
import { CLASS_NAMES, DEMO_BRANCHES, SECTIONS } from "@/features/students/schemas/student.schema";
import type { Student, StudentBranch } from "@/features/students/types/student.types";

type Section = (typeof SECTIONS)[number];

const selectCls =
  "h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50";

function getNextClassName(sourceClassName: string): string | null {
  const index = CLASS_NAMES.indexOf(sourceClassName);
  if (index === -1 || index >= CLASS_NAMES.length - 1) return null;
  return CLASS_NAMES[index + 1];
}

export function PromoteStudentsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [branch, setBranch] = useState<StudentBranch>(DEMO_BRANCHES[0]);
  const [sourceClassName, setSourceClassName] = useState<string>(CLASS_NAMES[0]);
  const [sourceSection, setSourceSection] = useState<Section>("A");
  const [targetSection, setTargetSection] = useState<Section>("A");
  const [candidates, setCandidates] = useState<Student[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const submittingRef = useRef(false);

  const nextClassName = getNextClassName(sourceClassName);
  const isLastClass = nextClassName === null;
  const sourceLabel = `${branch} · ${sourceClassName}-${sourceSection}`;
  const targetLabel = nextClassName ? `${branch} · ${nextClassName}-${targetSection}` : "—";

  useEffect(() => {
    let cancelled = false;
    getPromotionCandidatesAction(sourceClassName, sourceSection, branch)
      .then((list) => {
        if (cancelled) return;
        setCandidates(list);
        setSelectedIds(new Set(list.map((student) => student.id)));
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setCandidates([]);
        setSelectedIds(new Set());
        setError("Could not load students for the selected class and section.");
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [branch, sourceClassName, sourceSection]);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && (pending || submittingRef.current)) return;
    onOpenChange(nextOpen);
  }

  function handleSourceClassChange(value: string) {
    setSourceClassName(value);
    setConfirming(false);
    setError(null);
    setLoading(true);
  }

  function handleSourceSectionChange(value: Section) {
    setSourceSection(value);
    setConfirming(false);
    setError(null);
    setLoading(true);
  }

  function toggleStudent(id: string, checked: boolean) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function selectAll() {
    setSelectedIds(new Set(candidates.map((student) => student.id)));
  }

  function clearAll() {
    setSelectedIds(new Set());
  }

  function handleReview() {
    setError(null);
    if (isLastClass) {
      setError("Students in the final class cannot be promoted.");
      return;
    }
    if (selectedIds.size === 0) {
      setError("Select at least one student to promote.");
      return;
    }
    setConfirming(true);
  }

  function handleConfirmPromote() {
    if (!nextClassName || submittingRef.current) return;
    submittingRef.current = true;
    setError(null);

    const payload = {
      branch,
      sourceClassName,
      sourceSection,
      targetClassName: nextClassName,
      targetSection,
      studentIds: Array.from(selectedIds),
    };

    startTransition(async () => {
      try {
        const res = await promoteStudentsAction(payload);
        if (res.ok) {
          onOpenChange(false);
          return;
        }
        setConfirming(false);
        setError(res.message);
      } catch {
        setConfirming(false);
        setError("Could not promote students. Please try again.");
      } finally {
        submittingRef.current = false;
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Promote students</DialogTitle>
          <DialogDescription>
            Move active students to the next class. Admission numbers, guardians, and documents are preserved; new roll numbers are assigned in order of old roll numbers.
          </DialogDescription>
        </DialogHeader>

        <fieldset disabled={pending} className="min-w-0 space-y-4">
          {!confirming ? (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="promote-branch">Branch</Label>
                <select
                  id="promote-branch"
                  value={branch}
                  onChange={(e) => {
                    setBranch(e.target.value as StudentBranch);
                    setConfirming(false);
                    setError(null);
                    setLoading(true);
                  }}
                  className={selectCls}
                >
                  {DEMO_BRANCHES.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-3 rounded-lg border bg-muted/20 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Source
                  </p>
                  <div className="space-y-1.5">
                    <Label htmlFor="promote-source-class">Class</Label>
                    <select
                      id="promote-source-class"
                      value={sourceClassName}
                      onChange={(e) => handleSourceClassChange(e.target.value)}
                      className={selectCls}
                    >
                      {CLASS_NAMES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="promote-source-section">Section</Label>
                    <select
                      id="promote-source-section"
                      value={sourceSection}
                      onChange={(e) =>
                        handleSourceSectionChange(e.target.value as Section)
                      }
                      className={selectCls}
                    >
                      {SECTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-3 rounded-lg border bg-muted/20 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Target
                  </p>
                  <div className="space-y-1.5">
                    <Label htmlFor="promote-target-class">Class</Label>
                    <select
                      id="promote-target-class"
                      value={nextClassName ?? ""}
                      disabled
                      className={selectCls}
                    >
                      {nextClassName ? (
                        <option value={nextClassName}>{nextClassName}</option>
                      ) : (
                        <option value="">No next class</option>
                      )}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="promote-target-section">Section</Label>
                    <select
                      id="promote-target-section"
                      value={targetSection}
                      disabled={isLastClass}
                      onChange={(e) => setTargetSection(e.target.value as Section)}
                      className={selectCls}
                    >
                      {SECTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {isLastClass ? (
                <p
                  role="alert"
                  className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-foreground"
                >
                  Students in {sourceClassName} are already in the final class and cannot be promoted.
                </p>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-foreground">
                        Active students in {sourceLabel}
                      </span>
                      <Badge variant="secondary" className="tabular-nums">
                        {selectedIds.size} / {candidates.length}
                      </Badge>
                    </div>
                    {candidates.length > 0 ? (
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={selectAll}
                        >
                          Select all
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={clearAll}
                        >
                          Clear all
                        </Button>
                      </div>
                    ) : null}
                  </div>

                  {loading ? (
                    <div className="rounded-lg border bg-muted/20 px-4 py-8 text-center text-sm text-muted-foreground">
                      Loading students...
                    </div>
                  ) : candidates.length === 0 ? (
                    <div className="flex flex-col items-center gap-2 rounded-lg border bg-muted/20 px-4 py-8 text-center">
                      <span className="flex size-10 items-center justify-center rounded-xl border bg-muted/60 text-muted-foreground">
                        <Users className="size-5" aria-hidden="true" />
                      </span>
                      <p className="text-sm font-medium text-foreground">
                        No active students in {sourceLabel}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Choose a different source class or section.
                      </p>
                    </div>
                  ) : (
                    <ul className="max-h-60 divide-y divide-border overflow-y-auto rounded-lg border">
                      {candidates.map((student) => {
                        const checked = selectedIds.has(student.id);
                        const checkboxId = `promote-student-${student.id}`;

                        return (
                          <li
                            key={student.id}
                            className="flex items-center gap-3 px-3 py-2.5 hover:bg-muted/30"
                          >
                            <Checkbox
                              id={checkboxId}
                              checked={checked}
                              onCheckedChange={(value) =>
                                toggleStudent(student.id, value === true)
                              }
                            />
                            <Label
                              htmlFor={checkboxId}
                              className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 font-normal"
                            >
                              <span className="min-w-0 truncate font-medium text-foreground">
                                {student.name}
                              </span>
                              <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                                <span className="tabular-nums">
                                  Roll {student.rollNumber}
                                </span>
                                <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">
                                  {student.admissionNo}
                                </span>
                              </span>
                            </Label>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}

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
                  onClick={() => handleOpenChange(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleReview}
                  disabled={
                    isLastClass || loading || candidates.length === 0 || selectedIds.size === 0
                  }
                >
                  Continue
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <div className="space-y-3 rounded-lg border bg-muted/20 p-4">
                <p className="text-sm font-semibold text-foreground">
                  Confirm promotion
                </p>
                <Separator />
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Badge variant="secondary" className="tabular-nums">
                    {selectedIds.size}{" "}
                    {selectedIds.size === 1 ? "student" : "students"}
                  </Badge>
                  <span className="font-medium text-foreground">{sourceLabel}</span>
                  <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />
                  <span className="font-medium text-foreground">{targetLabel}</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {candidates.length - selectedIds.size > 0
                    ? `${candidates.length - selectedIds.size} unselected ${
                        candidates.length - selectedIds.size === 1
                          ? "student stays"
                          : "students stay"
                      } in ${sourceLabel}.`
                    : `All active students in ${sourceLabel} will be promoted.`}
                </p>
              </div>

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
                  onClick={() => setConfirming(false)}
                  disabled={pending}
                >
                  Back
                </Button>
                <Button
                  type="button"
                  onClick={handleConfirmPromote}
                  disabled={pending}
                >
                  {pending ? "Promoting..." : "Confirm promotion"}
                </Button>
              </DialogFooter>
            </>
          )}
        </fieldset>
      </DialogContent>
    </Dialog>
  );
}
