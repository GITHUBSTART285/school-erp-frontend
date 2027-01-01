"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useForm, useWatch, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { updateUserAction } from "@/app/(dashboard)/settings/users/actions";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Input } from "@/components/atoms/input";
import { Label } from "@/components/atoms/label";
import { Separator } from "@/components/atoms/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/molecules/dialog";
import { FormField } from "@/components/molecules/form-field";
import { ROLES, ROLE_IDS } from "@/constants/rbac";
import { nativeSelectClassName } from "@/lib/native-select";
import { cn } from "@/lib/utils";
import {
  updateUserSchema,
  type UpdateUserInput,
} from "@/schemas/users/manage-user.schema";
import type { BranchRef, RoleId } from "@/types/rbac/rbac.types";
import type {
  AssignableRegionOption,
  LinkableStudentOption,
  ManagedUser,
} from "@/types/users/user-management.types";
import {
  UserRoleScopeFields,
  toggleSelectionId,
} from "./user-role-scope-fields";

const dialogSelectCls = nativeSelectClassName({
  variant: "field",
  invalid: "full",
  disabledStyle: "default",
});

export function EditUserDialog({
  user,
  branches,
  linkableStudents,
  assignableRegions,
  isCurrentUser,
  onClose,
  onSuccess,
}: {
  user: ManagedUser;
  branches: readonly BranchRef[];
  linkableStudents: readonly LinkableStudentOption[];
  assignableRegions: readonly AssignableRegionOption[];
  isCurrentUser: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const initialBranch =
    user.branchId && branches.some((branch) => branch.id === user.branchId)
      ? user.branchId
      : "";

  const {
    control,
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<UpdateUserInput>({
    resolver: zodResolver(updateUserSchema),
    defaultValues: {
      fullName: user.fullName,
      email: user.email,
      mobileNumber: user.mobileNumber,
      loginId: user.loginId,
      roles: user.roles[0] ? [user.roles[0]] : [],
      branchId: initialBranch,
      studentId: user.studentId ?? "",
      linkedStudentIds: user.linkedStudentIds ? [...user.linkedStudentIds] : [],
      assignedRegionIds: user.assignedRegionIds
        ? [...user.assignedRegionIds]
        : [],
    },
  });

  const watchedBranchId = useWatch({ control, name: "branchId" });
  const watchedRoles = useWatch({ control, name: "roles" });
  const watchedStudentId = useWatch({ control, name: "studentId" }) ?? "";
  const watchedLinkedStudentIds = useWatch({
    control,
    name: "linkedStudentIds",
  });
  const watchedAssignedRegionIds = useWatch({
    control,
    name: "assignedRegionIds",
  });
  const selectedRoles = useMemo<RoleId[]>(
    () => (Array.isArray(watchedRoles) ? watchedRoles : []),
    [watchedRoles],
  );
  const selectedRole: RoleId | null = selectedRoles[0] ?? null;
  const selectedLinkedStudentIds = useMemo<string[]>(
    () =>
      Array.isArray(watchedLinkedStudentIds) ? watchedLinkedStudentIds : [],
    [watchedLinkedStudentIds],
  );
  const selectedAssignedRegionIds = useMemo<string[]>(
    () =>
      Array.isArray(watchedAssignedRegionIds) ? watchedAssignedRegionIds : [],
    [watchedAssignedRegionIds],
  );
  const branchField = register("branchId");

  function selectRole(roleId: RoleId) {
    if (isCurrentUser) return;
    setValue("roles", [roleId], { shouldValidate: true });
    if (roleId === "STUDENT") {
      setValue("linkedStudentIds", [], { shouldValidate: false });
      setValue("assignedRegionIds", [], { shouldValidate: false });
    } else if (roleId === "PARENT_GUARDIAN") {
      setValue("studentId", "", { shouldValidate: false });
      setValue("assignedRegionIds", [], { shouldValidate: false });
    } else if (roleId === "CITY_REGIONAL_HEAD") {
      setValue("studentId", "", { shouldValidate: false });
      setValue("linkedStudentIds", [], { shouldValidate: false });
    } else {
      setValue("studentId", "", { shouldValidate: false });
      setValue("linkedStudentIds", [], { shouldValidate: false });
      setValue("assignedRegionIds", [], { shouldValidate: false });
    }
  }

  function toggleAssignedRegion(regionId: string) {
    setValue(
      "assignedRegionIds",
      toggleSelectionId(selectedAssignedRegionIds, regionId),
      { shouldValidate: true },
    );
  }

  function toggleLinkedStudent(studentId: string) {
    setValue(
      "linkedStudentIds",
      toggleSelectionId(selectedLinkedStudentIds, studentId),
      { shouldValidate: true },
    );
  }

  function handleBranchChange(nextBranchId: string) {
    if (watchedStudentId) {
      const stillMatchesBranch = linkableStudents.some(
        (student) =>
          student.id === watchedStudentId && student.branch === nextBranchId,
      );
      if (!stillMatchesBranch) {
        setValue("studentId", "", { shouldValidate: false });
      }
    }
  }

  function submitValues(values: UpdateUserInput) {
    if (submittingRef.current || branches.length === 0) return;
    submittingRef.current = true;
    setServerError(null);

    const role = values.roles[0] ?? null;
    const payload: UpdateUserInput = {
      ...values,
      studentId:
        role === "STUDENT" ? (values.studentId?.trim() || null) : undefined,
      linkedStudentIds:
        role === "PARENT_GUARDIAN"
          ? Array.from(new Set(values.linkedStudentIds ?? []))
          : undefined,
      assignedRegionIds:
        role === "CITY_REGIONAL_HEAD"
          ? Array.from(new Set(values.assignedRegionIds ?? []))
          : undefined,
    };

    startTransition(async () => {
      try {
        const res = await updateUserAction(user.id, payload);
        if (res.ok) {
          onSuccess(`Updated account for ${values.fullName}.`);
          return;
        }
        if (res.fieldErrors) {
          let focused = false;
          for (const [key, message] of Object.entries(res.fieldErrors)) {
            setError(
              key as FieldPath<UpdateUserInput>,
              { message },
              focused ? undefined : { shouldFocus: true },
            );
            focused = true;
          }
        }
        setServerError(res.message);
      } catch {
        setServerError("Could not update user. Please try again.");
      } finally {
        submittingRef.current = false;
      }
    });
  }

  const rolesError = errors.roles?.root?.message ?? errors.roles?.message;
  const branchesUnavailable = branches.length === 0;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <DialogContent
        showCloseButton={!pending}
        className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"
      >
        <DialogHeader>
          <DialogTitle>Edit User</DialogTitle>
          <DialogDescription>
            Update profile details, branch assignment, and assigned role for{" "}
            {user.fullName}. Each user has exactly one role, and permissions are derived automatically from it.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(event) => {
            void handleSubmit(submitValues)(event);
          }}
          noValidate
        >
          <fieldset
            disabled={pending || branchesUnavailable}
            className="min-w-0 space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Full Name"
                htmlFor="edit-user-full-name"
                error={errors.fullName?.message}
              >
                <Input
                  id="edit-user-full-name"
                  className="h-9 bg-background"
                  aria-invalid={!!errors.fullName}
                  aria-describedby={
                    errors.fullName ? "edit-user-full-name-error" : undefined
                  }
                  {...register("fullName")}
                />
              </FormField>

              <FormField
                label="Login ID"
                htmlFor="edit-user-login-id"
                error={errors.loginId?.message}
              >
                <Input
                  id="edit-user-login-id"
                  className="h-9 bg-background"
                  aria-invalid={!!errors.loginId}
                  aria-describedby={
                    errors.loginId ? "edit-user-login-id-error" : undefined
                  }
                  {...register("loginId")}
                />
              </FormField>

              <FormField
                label="Email Address"
                htmlFor="edit-user-email"
                error={errors.email?.message}
              >
                <Input
                  id="edit-user-email"
                  type="email"
                  className="h-9 bg-background"
                  aria-invalid={!!errors.email}
                  aria-describedby={
                    errors.email ? "edit-user-email-error" : undefined
                  }
                  {...register("email")}
                />
              </FormField>

              <FormField
                label="Mobile Number"
                htmlFor="edit-user-mobile"
                error={errors.mobileNumber?.message}
              >
                <Input
                  id="edit-user-mobile"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  className="h-9 bg-background"
                  aria-invalid={!!errors.mobileNumber}
                  aria-describedby={
                    errors.mobileNumber ? "edit-user-mobile-error" : undefined
                  }
                  {...register("mobileNumber")}
                />
              </FormField>

              <div className="sm:col-span-2">
                <FormField
                  label="School Branch"
                  htmlFor="edit-user-branch"
                  error={errors.branchId?.message}
                >
                  <select
                    id="edit-user-branch"
                    className={dialogSelectCls}
                    aria-invalid={!!errors.branchId}
                    aria-describedby={
                      errors.branchId ? "edit-user-branch-error" : undefined
                    }
                    {...branchField}
                    onChange={(event) => {
                      branchField.onChange(event);
                      handleBranchChange(event.target.value);
                    }}
                  >
                    {branchesUnavailable ? (
                      <option value="">No authorized branches available</option>
                    ) : (
                      <>
                        <option value="">Select a school branch</option>
                        {branches.map((branch) => (
                          <option key={branch.id} value={branch.id}>
                            {branch.name}
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                </FormField>
              </div>
            </div>

            <Separator />

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>Assigned Role</Label>
                <Badge variant="secondary">
                  {selectedRole ? ROLES[selectedRole].label : "None selected"}
                </Badge>
              </div>
              {isCurrentUser ? (
                <p className="text-xs text-muted-foreground">
                  You cannot change your own assigned role.
                </p>
              ) : null}

              <div
                role="radiogroup"
                aria-label="Assigned role"
                aria-describedby={
                  rolesError ? "edit-user-roles-error" : undefined
                }
                className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3"
              >
                {ROLE_IDS.map((roleId) => {
                  const radioId = `edit-user-role-${roleId}`;
                  const checked = selectedRole === roleId;

                  return (
                    <div
                      key={roleId}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg border bg-muted/20 px-3 py-2",
                        isCurrentUser && "opacity-70",
                      )}
                    >
                      <input
                        id={radioId}
                        type="radio"
                        name="edit-user-role"
                        value={roleId}
                        checked={checked}
                        disabled={isCurrentUser}
                        onChange={() => selectRole(roleId)}
                        className="size-4 shrink-0 cursor-pointer accent-primary disabled:cursor-not-allowed"
                      />
                      <Label
                        htmlFor={radioId}
                        className={cn(
                          "text-xs font-normal leading-snug",
                          isCurrentUser
                            ? "cursor-not-allowed"
                            : "cursor-pointer",
                        )}
                      >
                        {ROLES[roleId].label}
                      </Label>
                    </div>
                  );
                })}
              </div>

              {rolesError ? (
                <p
                  id="edit-user-roles-error"
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {rolesError}
                </p>
              ) : null}
            </div>

            <UserRoleScopeFields
              selectedRole={selectedRole}
              branchId={watchedBranchId}
              linkedStudentIds={selectedLinkedStudentIds}
              assignedRegionIds={selectedAssignedRegionIds}
              linkableStudents={linkableStudents}
              assignableRegions={assignableRegions}
              studentSelectId="edit-user-student-link"
              studentFieldProps={register("studentId")}
              checkboxIdPrefix="edit"
              selectClassName={dialogSelectCls}
              listMaxHeightClassName="max-h-48"
              errors={{
                studentId: errors.studentId?.message,
                linkedStudentIds: errors.linkedStudentIds?.message,
                assignedRegionIds: errors.assignedRegionIds?.message,
              }}
              onToggleLinkedStudent={toggleLinkedStudent}
              onToggleAssignedRegion={toggleAssignedRegion}
            />

            {serverError ? (
              <p
                role="alert"
                className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {serverError}
              </p>
            ) : null}

            <DialogFooter className="mt-2">
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending || branchesUnavailable}>
                {pending ? "Saving..." : "Save changes"}
              </Button>
            </DialogFooter>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}
