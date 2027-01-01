"use client";

import { useMemo, type ComponentProps } from "react";

import { Badge } from "@/components/atoms/badge";
import { Label } from "@/components/atoms/label";
import { Separator } from "@/components/atoms/separator";
import { FormField } from "@/components/molecules/form-field";
import { cn } from "@/lib/utils";
import type { RoleId } from "@/types/rbac/rbac.types";
import type {
  AssignableRegionOption,
  LinkableStudentOption,
} from "@/types/users/user-management.types";

export function toggleSelectionId(
  current: readonly string[],
  id: string,
): string[] {
  return current.includes(id)
    ? current.filter((item) => item !== id)
    : [...current, id];
}

export type UserRoleScopeFieldsProps = {
  selectedRole: RoleId | null;
  branchId: string;
  linkedStudentIds: readonly string[];
  assignedRegionIds: readonly string[];
  linkableStudents: readonly LinkableStudentOption[];
  assignableRegions: readonly AssignableRegionOption[];
  studentSelectId: "reg-student-link" | "edit-user-student-link";
  studentFieldProps: ComponentProps<"select">;
  checkboxIdPrefix: "reg" | "edit";
  selectClassName: string;
  listMaxHeightClassName: "max-h-56" | "max-h-48";
  showDescriptions?: boolean;
  errors: {
    studentId?: string;
    linkedStudentIds?: string;
    assignedRegionIds?: string;
  };
  onToggleLinkedStudent: (studentId: string) => void;
  onToggleAssignedRegion: (regionId: string) => void;
};

export function UserRoleScopeFields({
  selectedRole,
  branchId,
  linkedStudentIds,
  assignedRegionIds,
  linkableStudents,
  assignableRegions,
  studentSelectId,
  studentFieldProps,
  checkboxIdPrefix,
  selectClassName,
  listMaxHeightClassName,
  showDescriptions = false,
  errors,
  onToggleLinkedStudent,
  onToggleAssignedRegion,
}: UserRoleScopeFieldsProps) {
  const branchStudents = useMemo<readonly LinkableStudentOption[]>(() => {
    if (!branchId) return [];
    return linkableStudents.filter((student) => student.branch === branchId);
  }, [linkableStudents, branchId]);

  const sectionSpacing = showDescriptions ? "space-y-2.5" : "space-y-2";

  if (selectedRole === "STUDENT") {
    return (
      <>
        <Separator />
        <div className={sectionSpacing}>
          {showDescriptions ? (
            <div className="space-y-0.5">
              <Label htmlFor={studentSelectId}>Linked Student</Label>
              <p className="text-xs text-muted-foreground">
                Link this login to a student record in the selected branch.
              </p>
            </div>
          ) : (
            <Label htmlFor={studentSelectId}>Linked Student</Label>
          )}
          {branchStudents.length === 0 ? (
            <p className="rounded-lg border bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
              No students available
            </p>
          ) : (
            <FormField
              label="Student Record"
              htmlFor={studentSelectId}
              error={errors.studentId}
            >
              <select
                id={studentSelectId}
                className={selectClassName}
                aria-invalid={!!errors.studentId}
                aria-describedby={
                  errors.studentId ? `${studentSelectId}-error` : undefined
                }
                {...studentFieldProps}
              >
                <option value="">Not linked yet</option>
                {branchStudents.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.name} ({student.admissionNo} ·{" "}
                    {student.className}-{student.section})
                  </option>
                ))}
              </select>
            </FormField>
          )}
        </div>
      </>
    );
  }

  if (selectedRole === "PARENT_GUARDIAN") {
    return (
      <>
        <Separator />
        <div className={sectionSpacing}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {showDescriptions ? (
              <div className="space-y-0.5">
                <Label>Linked Students</Label>
                <p className="text-xs text-muted-foreground">
                  Select one or more authorized student records for this parent or guardian.
                </p>
              </div>
            ) : (
              <Label>Linked Students</Label>
            )}
            <Badge variant="secondary">
              {linkedStudentIds.length} selected
            </Badge>
          </div>
          {linkableStudents.length === 0 ? (
            <p className="rounded-lg border bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
              No students available
            </p>
          ) : (
            <div
              className={cn(
                "grid gap-2 overflow-y-auto rounded-lg border bg-muted/10 p-2.5 sm:grid-cols-2",
                listMaxHeightClassName,
              )}
            >
              {linkableStudents.map((student) => {
                const checkboxId = `${checkboxIdPrefix}-linked-student-${student.id}`;
                const checked = linkedStudentIds.includes(student.id);
                return (
                  <div
                    key={student.id}
                    className="flex items-start gap-2.5 rounded-md border bg-background px-3 py-2"
                  >
                    <input
                      id={checkboxId}
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleLinkedStudent(student.id)}
                      className="mt-0.5 size-4 shrink-0 cursor-pointer accent-primary disabled:cursor-not-allowed"
                    />
                    <Label
                      htmlFor={checkboxId}
                      className="cursor-pointer text-xs font-normal leading-snug"
                    >
                      <span className="block font-medium text-foreground">
                        {student.name}
                      </span>
                      <span className="text-muted-foreground">
                        {student.admissionNo} · {student.className}-
                        {student.section} · {student.branch}
                      </span>
                    </Label>
                  </div>
                );
              })}
            </div>
          )}
          {errors.linkedStudentIds ? (
            <p role="alert" className="text-xs text-destructive">
              {errors.linkedStudentIds}
            </p>
          ) : null}
        </div>
      </>
    );
  }

  if (selectedRole === "CITY_REGIONAL_HEAD") {
    return (
      <>
        <Separator />
        <div className={sectionSpacing}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {showDescriptions ? (
              <div className="space-y-0.5">
                <Label>Assigned Regions</Label>
                <p className="text-xs text-muted-foreground">
                  Select regions this regional head may access. Leave empty to deny branch access until assigned.
                </p>
              </div>
            ) : (
              <Label>Assigned Regions</Label>
            )}
            <Badge variant="secondary">
              {assignedRegionIds.length} selected
            </Badge>
          </div>
          {assignableRegions.length === 0 ? (
            <p className="rounded-lg border bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
              No regions available
            </p>
          ) : (
            <div
              className={cn(
                "grid gap-2 overflow-y-auto rounded-lg border bg-muted/10 p-2.5 sm:grid-cols-2",
                listMaxHeightClassName,
              )}
            >
              {assignableRegions.map((region) => {
                const checkboxId = `${checkboxIdPrefix}-region-${region.id}`;
                const checked = assignedRegionIds.includes(region.id);
                return (
                  <div
                    key={region.id}
                    className="flex items-start gap-2.5 rounded-md border bg-background px-3 py-2"
                  >
                    <input
                      id={checkboxId}
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleAssignedRegion(region.id)}
                      className="mt-0.5 size-4 shrink-0 cursor-pointer accent-primary disabled:cursor-not-allowed"
                    />
                    <Label
                      htmlFor={checkboxId}
                      className="cursor-pointer text-xs font-normal leading-snug"
                    >
                      <span className="block font-medium text-foreground">
                        {region.name}
                      </span>
                      <span className="text-muted-foreground">
                        {region.code}
                      </span>
                    </Label>
                  </div>
                );
              })}
            </div>
          )}
          {errors.assignedRegionIds ? (
            <p role="alert" className="text-xs text-destructive">
              {errors.assignedRegionIds}
            </p>
          ) : null}
        </div>
      </>
    );
  }

  return null;
}
