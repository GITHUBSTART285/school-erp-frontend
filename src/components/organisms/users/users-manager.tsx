"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  KeyRound,
  Pencil,
  Search,
  SearchX,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  X,
} from "lucide-react";

import {
  resetUserPasswordAction,
  setUserActiveAction,
  updateUserAction,
} from "@/app/(dashboard)/settings/users/actions";
import { Badge } from "@/components/atoms/badge";
import { Button, buttonVariants } from "@/components/atoms/button";
import { Card } from "@/components/atoms/card";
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
import { PasswordStrength } from "@/components/molecules/password-strength";
import { ROLES, ROLE_IDS, ROLE_LIST } from "@/constants/rbac";
import { getUserPermissions } from "@/lib/rbac";
import { cn } from "@/lib/utils";
import {
  resetUserPasswordSchema,
  updateUserSchema,
  type ResetUserPasswordInput,
  type UpdateUserInput,
} from "@/schemas/users/manage-user.schema";
import type { ManagedUser } from "@/services/users/user-management.service";
import type { BranchRef, RoleId } from "@/types/rbac/rbac.types";
import type {
  AssignableRegionOption,
  LinkableStudentOption,
} from "@/types/users/user-management.types";

const PAGE_SIZE = 10;

const filterSelectCls =
  "h-9 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-44";

const dialogSelectCls =
  "h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 disabled:cursor-not-allowed disabled:opacity-50";

function formatCreatedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function getBranchScopeLabel(user: ManagedUser): string {
  if (user.authorizedBranchIds.length > 0) {
    return user.authorizedBranchIds.join(", ");
  }
  return user.branchId ?? "—";
}

function StatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "whitespace-nowrap rounded-md border-transparent px-2 py-0.5 text-[11px] font-medium",
        isActive
          ? "bg-success/10 text-success"
          : "bg-destructive/10 text-destructive",
      )}
    >
      {isActive ? "Active" : "Disabled"}
    </Badge>
  );
}

function EditUserDialog({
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
      : (branches[0]?.id ?? "");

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
  const branchStudents = useMemo<readonly LinkableStudentOption[]>(() => {
    if (!watchedBranchId) return [];
    return linkableStudents.filter(
      (student) => student.branch === watchedBranchId,
    );
  }, [linkableStudents, watchedBranchId]);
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
    const next = selectedAssignedRegionIds.includes(regionId)
      ? selectedAssignedRegionIds.filter((id) => id !== regionId)
      : [...selectedAssignedRegionIds, regionId];
    setValue("assignedRegionIds", next, { shouldValidate: true });
  }

  function toggleLinkedStudent(studentId: string) {
    const next = selectedLinkedStudentIds.includes(studentId)
      ? selectedLinkedStudentIds.filter((id) => id !== studentId)
      : [...selectedLinkedStudentIds, studentId];
    setValue("linkedStudentIds", next, { shouldValidate: true });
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
                      branches.map((branch) => (
                        <option key={branch.id} value={branch.id}>
                          {branch.name}
                        </option>
                      ))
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

            {selectedRole === "STUDENT" ? (
              <>
                <Separator />
                <div className="space-y-2">
                  <Label htmlFor="edit-user-student-link">Linked Student</Label>
                  {branchStudents.length === 0 ? (
                    <p className="rounded-lg border bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
                      No students available
                    </p>
                  ) : (
                    <FormField
                      label="Student Record"
                      htmlFor="edit-user-student-link"
                      error={errors.studentId?.message}
                    >
                      <select
                        id="edit-user-student-link"
                        className={dialogSelectCls}
                        aria-invalid={!!errors.studentId}
                        aria-describedby={
                          errors.studentId
                            ? "edit-user-student-link-error"
                            : undefined
                        }
                        {...register("studentId")}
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
            ) : null}

            {selectedRole === "PARENT_GUARDIAN" ? (
              <>
                <Separator />
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label>Linked Students</Label>
                    <Badge variant="secondary">
                      {selectedLinkedStudentIds.length} selected
                    </Badge>
                  </div>
                  {linkableStudents.length === 0 ? (
                    <p className="rounded-lg border bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
                      No students available
                    </p>
                  ) : (
                    <div className="grid max-h-48 gap-2 overflow-y-auto rounded-lg border bg-muted/10 p-2.5 sm:grid-cols-2">
                      {linkableStudents.map((student) => {
                        const checkboxId = `edit-linked-student-${student.id}`;
                        const checked = selectedLinkedStudentIds.includes(
                          student.id,
                        );
                        return (
                          <div
                            key={student.id}
                            className="flex items-start gap-2.5 rounded-md border bg-background px-3 py-2"
                          >
                            <input
                              id={checkboxId}
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleLinkedStudent(student.id)}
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
                  {errors.linkedStudentIds?.message ? (
                    <p role="alert" className="text-xs text-destructive">
                      {errors.linkedStudentIds.message}
                    </p>
                  ) : null}
                </div>
              </>
            ) : null}

            {selectedRole === "CITY_REGIONAL_HEAD" ? (
              <>
                <Separator />
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label>Assigned Regions</Label>
                    <Badge variant="secondary">
                      {selectedAssignedRegionIds.length} selected
                    </Badge>
                  </div>
                  {assignableRegions.length === 0 ? (
                    <p className="rounded-lg border bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
                      No regions available
                    </p>
                  ) : (
                    <div className="grid max-h-48 gap-2 overflow-y-auto rounded-lg border bg-muted/10 p-2.5 sm:grid-cols-2">
                      {assignableRegions.map((region) => {
                        const checkboxId = `edit-region-${region.id}`;
                        const checked = selectedAssignedRegionIds.includes(
                          region.id,
                        );
                        return (
                          <div
                            key={region.id}
                            className="flex items-start gap-2.5 rounded-md border bg-background px-3 py-2"
                          >
                            <input
                              id={checkboxId}
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleAssignedRegion(region.id)}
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
                  {errors.assignedRegionIds?.message ? (
                    <p role="alert" className="text-xs text-destructive">
                      {errors.assignedRegionIds.message}
                    </p>
                  ) : null}
                </div>
              </>
            ) : null}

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

function ResetPasswordDialog({
  user,
  onClose,
  onSuccess,
}: {
  user: ManagedUser;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ResetUserPasswordInput>({
    resolver: zodResolver(resetUserPasswordSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
  });

  const watchedPassword = useWatch({ control, name: "password" }) ?? "";

  function submitValues(values: ResetUserPasswordInput) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setServerError(null);

    startTransition(async () => {
      try {
        const res = await resetUserPasswordAction(user.id, values);
        if (res.ok) {
          onSuccess(
            `Password reset for ${user.fullName}. Existing sessions were signed out.`,
          );
          return;
        }
        if (res.fieldErrors) {
          let focused = false;
          for (const [key, message] of Object.entries(res.fieldErrors)) {
            setError(
              key as FieldPath<ResetUserPasswordInput>,
              { message },
              focused ? undefined : { shouldFocus: true },
            );
            focused = true;
          }
        }
        setServerError(res.message);
      } catch {
        setServerError("Could not reset password. Please try again.");
      } finally {
        submittingRef.current = false;
      }
    });
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <DialogContent
        showCloseButton={!pending}
        className="max-h-[90vh] overflow-y-auto sm:max-w-md"
      >
        <DialogHeader>
          <DialogTitle>Reset Password</DialogTitle>
          <DialogDescription>
            Set a new password for {user.fullName} ({user.loginId}). Any active sessions for this user will be signed out.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(event) => {
            void handleSubmit(submitValues)(event);
          }}
          noValidate
        >
          <fieldset disabled={pending} className="min-w-0 space-y-4">
            <FormField
              label="New Password"
              htmlFor="reset-new-password"
              error={errors.password?.message}
            >
              <div className="relative">
                <Input
                  id="reset-new-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  className="h-9 bg-background pr-10"
                  aria-invalid={!!errors.password}
                  aria-describedby={
                    errors.password
                      ? "reset-new-password-error reset-password-strength"
                      : "reset-password-strength"
                  }
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide new password" : "Show new password"}
                  aria-pressed={showPassword}
                  className="absolute right-1.5 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
                >
                  {showPassword ? (
                    <EyeOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Eye className="size-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </FormField>

            <FormField
              label="Confirm Password"
              htmlFor="reset-confirm-password"
              error={errors.confirmPassword?.message}
            >
              <div className="relative">
                <Input
                  id="reset-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  className="h-9 bg-background pr-10"
                  aria-invalid={!!errors.confirmPassword}
                  aria-describedby={
                    errors.confirmPassword
                      ? "reset-confirm-password-error"
                      : undefined
                  }
                  {...register("confirmPassword")}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword
                      ? "Hide confirm password"
                      : "Show confirm password"
                  }
                  aria-pressed={showConfirmPassword}
                  className="absolute right-1.5 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Eye className="size-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </FormField>

            <PasswordStrength
              id="reset-password-strength"
              password={watchedPassword}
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
              <Button type="submit" disabled={pending}>
                {pending ? "Resetting..." : "Reset password"}
              </Button>
            </DialogFooter>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ToggleUserActiveDialog({
  user,
  onClose,
  onSuccess,
}: {
  user: ManagedUser;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const nextActive = !user.isActive;

  function handleConfirm() {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setServerError(null);

    startTransition(async () => {
      try {
        const res = await setUserActiveAction(user.id, nextActive);
        if (res.ok) {
          onSuccess(
            nextActive
              ? `${user.fullName} has been reactivated.`
              : `${user.fullName} has been deactivated and signed out.`,
          );
          return;
        }
        setServerError(res.message);
      } catch {
        setServerError(
          nextActive
            ? "Could not activate user. Please try again."
            : "Could not deactivate user. Please try again.",
        );
      } finally {
        submittingRef.current = false;
      }
    });
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <DialogContent showCloseButton={!pending} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {nextActive ? "Activate User Account" : "Deactivate User Account"}
          </DialogTitle>
          <DialogDescription>
            {nextActive
              ? `Allow ${user.fullName} (${user.loginId}) to sign in again with their existing roles.`
              : `Prevent ${user.fullName} (${user.loginId}) from signing in. Any active sessions for this user will be signed out immediately.`}
          </DialogDescription>
        </DialogHeader>

        {serverError ? (
          <p
            role="alert"
            className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {serverError}
          </p>
        ) : null}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant={nextActive ? "default" : "destructive"}
            disabled={pending}
            onClick={handleConfirm}
          >
            {pending
              ? nextActive
                ? "Activating..."
                : "Deactivating..."
              : nextActive
                ? "Activate user"
                : "Deactivate user"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function UsersManager({
  users,
  branches,
  linkableStudents = [],
  assignableRegions = [],
  currentUserId,
  isDevMode,
}: {
  users: ManagedUser[];
  branches: BranchRef[];
  linkableStudents?: readonly LinkableStudentOption[];
  assignableRegions?: readonly AssignableRegionOption[];
  currentUserId?: string;
  isDevMode: boolean;
}) {
  const studentsById = useMemo(
    () => new Map(linkableStudents.map((student) => [student.id, student])),
    [linkableStudents],
  );
  const regionsById = useMemo(
    () => new Map(assignableRegions.map((region) => [region.id, region])),
    [assignableRegions],
  );
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedRole, setSelectedRole] = useState<"all" | RoleId>("all");
  const [selectedStatus, setSelectedStatus] = useState<
    "all" | "active" | "disabled"
  >("all");
  const [selectedBranch, setSelectedBranch] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState<ManagedUser | null>(null);
  const [editing, setEditing] = useState<ManagedUser | null>(null);
  const [resettingPassword, setResettingPassword] =
    useState<ManagedUser | null>(null);
  const [togglingActive, setTogglingActive] = useState<ManagedUser | null>(
    null,
  );
  const [notice, setNotice] = useState<string | null>(null);

  const counts = useMemo(() => {
    const active = users.filter((u) => u.isActive).length;
    return {
      total: users.length,
      active,
      disabled: users.length - active,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((user) => {
      if (selectedRole !== "all" && !user.roles.includes(selectedRole)) {
        return false;
      }
      if (selectedStatus === "active" && !user.isActive) {
        return false;
      }
      if (selectedStatus === "disabled" && user.isActive) {
        return false;
      }
      if (selectedBranch !== "all") {
        const matchesBranch =
          user.branchId === selectedBranch ||
          user.authorizedBranchIds.includes(selectedBranch);
        if (!matchesBranch) return false;
      }
      if (!q) return true;
      return (
        user.fullName.toLowerCase().includes(q) ||
        user.loginId.toLowerCase().includes(q) ||
        user.email.toLowerCase().includes(q)
      );
    });
  }, [users, query, selectedRole, selectedStatus, selectedBranch]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedUsers = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredUsers.slice(start, start + PAGE_SIZE);
  }, [filteredUsers, safePage]);

  const effectivePermissions = useMemo(() => {
    if (!viewing) return [];
    return Array.from(
      getUserPermissions({
        id: viewing.id,
        name: viewing.fullName,
        email: viewing.email,
        roles: viewing.roles,
      }),
    );
  }, [viewing]);

  const hasFilters =
    query.trim() !== "" ||
    selectedRole !== "all" ||
    selectedStatus !== "all" ||
    selectedBranch !== "all";

  function clearFilters() {
    setQuery("");
    setSelectedRole("all");
    setSelectedStatus("all");
    setSelectedBranch("all");
    setPage(1);
  }

  function handleActionSuccess(message: string) {
    setEditing(null);
    setResettingPassword(null);
    setTogglingActive(null);
    setNotice(message);
    router.refresh();
  }

  return (
    <div className="space-y-component">
      {notice ? (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-lg border border-success/20 bg-success/10 px-3.5 py-2.5 text-sm text-success"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notification"
            className="rounded-sm p-0.5 hover:bg-success/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-col gap-3 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              Registered Users
            </h2>
            <Badge
              variant="secondary"
              className="rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums"
            >
              {counts.total} total
            </Badge>
            <Badge
              variant="outline"
              className="rounded-md border-transparent bg-success/10 px-2 py-0.5 text-[11px] font-medium tabular-nums text-success"
            >
              {counts.active} active
            </Badge>
            <Badge
              variant="outline"
              className="rounded-md border-transparent bg-destructive/10 px-2 py-0.5 text-[11px] font-medium tabular-nums text-destructive"
            >
              {counts.disabled} disabled
            </Badge>
            {isDevMode ? (
              <Badge
                variant="outline"
                className="rounded-md px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
              >
                Development data (in-memory)
              </Badge>
            ) : null}
          </div>

          <Link
            href="/settings/users/register"
            className={cn(
              buttonVariants({ variant: "default", size: "sm" }),
              "h-9 self-start px-3.5 sm:self-auto",
            )}
          >
            <UserPlus aria-hidden="true" />
            Register New User
          </Link>
        </div>

        <div className="flex flex-col gap-2.5 border-b bg-muted/30 px-4 py-2.5 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1 sm:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Search name, Login ID, or email..."
              aria-label="Search users"
              className={cn("h-9 bg-card pl-9", query ? "pr-8" : "pr-3")}
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setPage(1);
                }}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedRole}
              onChange={(event) => {
                setSelectedRole(event.target.value as "all" | RoleId);
                setPage(1);
              }}
              aria-label="Filter by role"
              className={filterSelectCls}
            >
              <option value="all">All roles</option>
              {ROLE_LIST.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.label}
                </option>
              ))}
            </select>

            <select
              value={selectedStatus}
              onChange={(event) => {
                setSelectedStatus(
                  event.target.value as "all" | "active" | "disabled",
                );
                setPage(1);
              }}
              aria-label="Filter by status"
              className={filterSelectCls}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="disabled">Disabled</option>
            </select>

            {branches.length > 0 ? (
              <select
                value={selectedBranch}
                onChange={(event) => {
                  setSelectedBranch(event.target.value);
                  setPage(1);
                }}
                aria-label="Filter by branch"
                className={filterSelectCls}
              >
                <option value="all">All branches</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
            ) : null}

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

        <div className="overflow-x-auto">
          <table
            aria-label="Registered users list"
            className="w-full text-left text-sm"
          >
            <thead className="bg-muted/60">
              <tr className="border-b text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {[
                  "Login ID",
                  "Full Name",
                  "Email",
                  "Role",
                  "Branch Scope",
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
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center">
                    <div className="mx-auto flex max-w-xs flex-col items-center gap-2.5">
                      <span className="flex size-11 items-center justify-center rounded-xl border border-border bg-muted/60 text-muted-foreground">
                        {hasFilters ? (
                          <SearchX className="size-5" aria-hidden="true" />
                        ) : (
                          <Users className="size-5" aria-hidden="true" />
                        )}
                      </span>
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-foreground">
                          {hasFilters
                            ? "No matching users"
                            : "No users registered yet"}
                        </p>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {hasFilters
                            ? "No registered users match your current search or role filter."
                            : isDevMode
                              ? "Use Register New User above to add development test accounts. Backend user storage is not connected yet."
                              : "Backend user management API is not connected yet."}
                        </p>
                      </div>
                      {hasFilters ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={clearFilters}
                          className="mt-1 h-9 px-4"
                        >
                          Clear filters
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedUsers.map((user) => {
                  const isCurrentUser =
                    Boolean(currentUserId) && user.id === currentUserId;
                  return (
                  <tr
                    key={user.id}
                    className="transition-colors hover:bg-muted/40"
                  >
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                        {user.loginId}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-medium text-foreground">
                      <span className="inline-flex items-center gap-2">
                        {user.fullName}
                        {isCurrentUser ? (
                          <Badge
                            variant="outline"
                            className="rounded-md px-1.5 py-0 text-[10px] font-medium text-muted-foreground"
                          >
                            You
                          </Badge>
                        ) : null}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                      {user.email}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {user.roles.map((roleId) => (
                          <Badge
                            key={roleId}
                            variant="secondary"
                            className="whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-medium"
                          >
                            {ROLES[roleId]?.label ?? roleId}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                      {getBranchScopeLabel(user)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <StatusBadge isActive={user.isActive} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setViewing(user)}
                          aria-label={`View ${user.fullName}`}
                          title="View details"
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <Eye aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setEditing(user)}
                          aria-label={`Edit ${user.fullName}`}
                          title="Edit user"
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <Pencil aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setResettingPassword(user)}
                          aria-label={`Reset password for ${user.fullName}`}
                          title="Reset password"
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <KeyRound aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={isCurrentUser && user.isActive}
                          onClick={() => setTogglingActive(user)}
                          aria-label={
                            isCurrentUser && user.isActive
                              ? "Cannot deactivate your own account"
                              : user.isActive
                                ? `Deactivate ${user.fullName}`
                                : `Activate ${user.fullName}`
                          }
                          title={
                            isCurrentUser && user.isActive
                              ? "You cannot deactivate your own account"
                              : user.isActive
                                ? "Deactivate user"
                                : "Activate user"
                          }
                          className={cn(
                            user.isActive
                              ? "text-muted-foreground hover:text-destructive"
                              : "text-muted-foreground hover:text-success",
                          )}
                        >
                          {user.isActive ? (
                            <UserX aria-hidden="true" />
                          ) : (
                            <UserCheck aria-hidden="true" />
                          )}
                        </Button>
                      </div>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {filteredUsers.length > PAGE_SIZE ? (
          <div className="flex items-center justify-between gap-3 border-t bg-muted/20 px-4 py-2.5 text-xs text-muted-foreground">
            <span className="tabular-nums">
              Showing {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filteredUsers.length)} of{" "}
              {filteredUsers.length} users
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                aria-label="Previous page"
                className="h-8 gap-1 px-2.5"
              >
                <ChevronLeft className="size-3.5" aria-hidden="true" />
                Previous
              </Button>
              <span className="px-2 font-medium tabular-nums text-foreground">
                Page {safePage} of {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() =>
                  setPage((prev) => Math.min(totalPages, prev + 1))
                }
                aria-label="Next page"
                className="h-8 gap-1 px-2.5"
              >
                Next
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        ) : null}
      </Card>

      {viewing ? (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setViewing(null);
          }}
        >
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <span>{viewing.fullName}</span>
                <StatusBadge isActive={viewing.isActive} />
              </DialogTitle>
              <DialogDescription>
                Login ID: {viewing.loginId}
              </DialogDescription>
            </DialogHeader>
            <Separator />
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Email</dt>
                <dd className="break-all text-right font-medium text-foreground">
                  {viewing.email}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Mobile</dt>
                <dd className="tabular-nums font-medium text-foreground">
                  {viewing.mobileNumber}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Branch Scope</dt>
                <dd className="text-right font-medium text-foreground">
                  {getBranchScopeLabel(viewing)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Created</dt>
                <dd className="tabular-nums font-medium text-foreground">
                  {formatCreatedDate(viewing.createdAt)}
                </dd>
              </div>
              <div className="space-y-1.5">
                <dt className="text-muted-foreground">Assigned Role</dt>
                <dd className="flex flex-wrap gap-1.5">
                  {viewing.roles.map((roleId) => (
                    <Badge
                      key={roleId}
                      variant="secondary"
                      className="rounded-md px-2 py-0.5 text-xs font-medium"
                    >
                      {ROLES[roleId]?.label ?? roleId}
                    </Badge>
                  ))}
                </dd>
              </div>
              {viewing.roles.includes("CITY_REGIONAL_HEAD") ? (
                <div className="space-y-1.5">
                  <dt className="text-muted-foreground">Assigned Regions</dt>
                  <dd className="flex flex-wrap gap-1.5">
                    {(viewing.assignedRegionIds ?? []).length === 0 ? (
                      <span className="text-xs text-muted-foreground">
                        None assigned
                      </span>
                    ) : (
                      (viewing.assignedRegionIds ?? []).map((regionId) => {
                        const region = regionsById.get(regionId);
                        return (
                          <Badge
                            key={regionId}
                            variant="outline"
                            className="rounded-md px-2 py-0.5 text-xs font-normal"
                          >
                            {region
                              ? `${region.name} (${region.code})`
                              : regionId}
                          </Badge>
                        );
                      })
                    )}
                  </dd>
                </div>
              ) : null}
              {viewing.roles.includes("STUDENT") && viewing.studentId ? (
                <div className="space-y-1.5">
                  <dt className="text-muted-foreground">Linked Student</dt>
                  <dd className="text-xs font-medium text-foreground">
                    {(() => {
                      const student = studentsById.get(viewing.studentId);
                      return student
                        ? `${student.name} (${student.admissionNo} · ${student.className}-${student.section})`
                        : viewing.studentId;
                    })()}
                  </dd>
                </div>
              ) : null}
              {viewing.roles.includes("PARENT_GUARDIAN") &&
              viewing.linkedStudentIds &&
              viewing.linkedStudentIds.length > 0 ? (
                <div className="space-y-1.5">
                  <dt className="text-muted-foreground">Linked Students</dt>
                  <dd className="flex flex-wrap gap-1.5">
                    {viewing.linkedStudentIds.map((studentId) => {
                      const student = studentsById.get(studentId);
                      return (
                        <Badge
                          key={studentId}
                          variant="outline"
                          className="rounded-md px-2 py-0.5 text-xs font-normal"
                        >
                          {student
                            ? `${student.name} (${student.admissionNo} · ${student.className}-${student.section})`
                            : studentId}
                        </Badge>
                      );
                    })}
                  </dd>
                </div>
              ) : null}
              <div className="space-y-1.5">
                <dt className="text-muted-foreground">
                  Effective Permissions (Role-derived)
                </dt>
                <dd className="flex flex-wrap gap-1.5">
                  {effectivePermissions.length === 0 ? (
                    <span className="text-xs text-muted-foreground">
                      None specified
                    </span>
                  ) : (
                    effectivePermissions.map((permission) => (
                      <Badge
                        key={permission}
                        variant="outline"
                        className="rounded-md px-2 py-0.5 font-mono text-[11px] font-normal text-muted-foreground"
                      >
                        {permission}
                      </Badge>
                    ))
                  )}
                </dd>
              </div>
            </dl>
          </DialogContent>
        </Dialog>
      ) : null}

      {editing ? (
        <EditUserDialog
          user={editing}
          branches={branches}
          linkableStudents={linkableStudents}
          assignableRegions={assignableRegions}
          isCurrentUser={
            Boolean(currentUserId) && editing.id === currentUserId
          }
          onClose={() => setEditing(null)}
          onSuccess={handleActionSuccess}
        />
      ) : null}

      {resettingPassword ? (
        <ResetPasswordDialog
          user={resettingPassword}
          onClose={() => setResettingPassword(null)}
          onSuccess={handleActionSuccess}
        />
      ) : null}

      {togglingActive ? (
        <ToggleUserActiveDialog
          user={togglingActive}
          onClose={() => setTogglingActive(null)}
          onSuccess={handleActionSuccess}
        />
      ) : null}
    </div>
  );
}
