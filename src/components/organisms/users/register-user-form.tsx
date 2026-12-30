"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useForm, useWatch, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  UserPlus,
} from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { Button, buttonVariants } from "@/components/atoms/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/atoms/card";
import { Input } from "@/components/atoms/input";
import { Label } from "@/components/atoms/label";
import { Separator } from "@/components/atoms/separator";
import { FormField } from "@/components/molecules/form-field";
import { PasswordStrength } from "@/components/molecules/password-strength";
import { cn } from "@/lib/utils";
import { ROLES, ROLE_IDS } from "@/constants/rbac";
import {
  getAssignableRoles,
  getAssignableRolesForBranch,
} from "@/lib/rbac";
import { registerUserAction } from "@/app/(dashboard)/settings/users/register/actions";
import {
  registerUserSchema,
  type RegisterUserInput,
} from "@/schemas/users/register-user.schema";
import type {
  AuthUser,
  BranchRef,
  RoleId,
} from "@/types/rbac/rbac.types";
import type {
  AssignableRegionOption,
  LinkableStudentOption,
} from "@/types/users/user-management.types";

const selectCls =
  "h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 disabled:cursor-not-allowed disabled:opacity-50";

type RegisterUserFormProps =
  | {
      currentUser: AuthUser;
      registerableBranches: readonly BranchRef[];
      linkableStudents?: readonly LinkableStudentOption[];
      assignableRegions?: readonly AssignableRegionOption[];
      previewMode?: false;
    }
  | {
      currentUser?: null;
      registerableBranches: readonly BranchRef[];
      linkableStudents?: readonly LinkableStudentOption[];
      assignableRegions?: readonly AssignableRegionOption[];
      previewMode: true;
    };

export function RegisterUserForm({
  currentUser = null,
  registerableBranches,
  linkableStudents = [],
  assignableRegions = [],
  previewMode = false,
}: RegisterUserFormProps) {
  const [pending, startTransition] = useTransition();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const isPreview = previewMode === true;
  const branchesUnavailable = registerableBranches.length === 0;
  const formDisabled = pending || branchesUnavailable || isPreview;
  const singleBranch =
    registerableBranches.length === 1 ? registerableBranches[0] : null;

  const {
    control,
    register,
    handleSubmit,
    setValue,
    setError,
    reset,
    formState: { errors },
  } = useForm<RegisterUserInput>({
    resolver: zodResolver(registerUserSchema),
    defaultValues: {
      fullName: "",
      email: "",
      mobileNumber: "",
      loginId: "",
      password: "",
      confirmPassword: "",
      roles: [],
      branchId: singleBranch?.id ?? "",
      studentId: "",
      linkedStudentIds: [],
      assignedRegionIds: [],
    },
  });

  const watchedBranchId = useWatch({ control, name: "branchId" });
  const watchedRoles = useWatch({ control, name: "roles" });
  const watchedPassword = useWatch({ control, name: "password" }) ?? "";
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

  const assignableRoleIds = useMemo<RoleId[]>(() => {
    if (isPreview) {
      return [...ROLE_IDS];
    }
    if (watchedBranchId && registerableBranches.length > 0) {
      return getAssignableRolesForBranch(
        currentUser,
        watchedBranchId,
        registerableBranches,
      );
    }
    return getAssignableRoles(currentUser);
  }, [currentUser, isPreview, registerableBranches, watchedBranchId]);

  const branchField = register("branchId");

  function selectRole(roleId: RoleId) {
    if (isPreview || !assignableRoleIds.includes(roleId)) return;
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
    const allowedForNext = nextBranchId
      ? new Set(
          getAssignableRolesForBranch(
            currentUser,
            nextBranchId,
            registerableBranches,
          ),
        )
      : new Set(getAssignableRoles(currentUser));
    const prunedRoles = selectedRoles.filter((roleId) =>
      allowedForNext.has(roleId),
    );
    if (prunedRoles.length !== selectedRoles.length) {
      setValue("roles", prunedRoles, { shouldValidate: true });
    }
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

  function submitValues(values: RegisterUserInput) {
    if (submittingRef.current || branchesUnavailable || isPreview) return;
    submittingRef.current = true;
    setServerError(null);
    setSuccessMessage(null);

    const role = values.roles[0] ?? null;
    const payload: RegisterUserInput = {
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
        const res = await registerUserAction(payload);
        if (res.ok) {
          setSuccessMessage(
            res.loginId
              ? `User registered successfully (Login ID: ${res.loginId}).`
              : "User registered successfully.",
          );
          reset({
            fullName: "",
            email: "",
            mobileNumber: "",
            loginId: "",
            password: "",
            confirmPassword: "",
            roles: [],
            branchId: singleBranch?.id ?? "",
            studentId: "",
            linkedStudentIds: [],
            assignedRegionIds: [],
          });
          return;
        }
        if (res.fieldErrors) {
          let focused = false;
          for (const [key, message] of Object.entries(res.fieldErrors)) {
            setError(
              key as FieldPath<RegisterUserInput>,
              { message },
              focused ? undefined : { shouldFocus: true },
            );
            focused = true;
          }
        }
        setServerError(res.message);
      } catch {
        setServerError("Could not register user. Please try again.");
      } finally {
        submittingRef.current = false;
      }
    });
  }

  const rolesError = errors.roles?.root?.message ?? errors.roles?.message;

  return (
    <Card className="gap-0 py-0">
      <CardHeader className="flex flex-col gap-1 p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle className="text-base font-semibold">
            Register User Account
          </CardTitle>
          <Badge variant="outline" className="text-[11px] font-medium">
            {process.env.NODE_ENV === "development"
              ? "Development data"
              : "Backend pending"}
          </Badge>
          {isPreview ? (
            <Badge variant="secondary" className="text-[11px] font-medium">
              Dev preview · submission disabled
            </Badge>
          ) : null}
        </div>
        <CardDescription>
          Assign one authorized role within your permitted branch scope.
        </CardDescription>
      </CardHeader>

      <Separator />

      <CardContent className="p-5 sm:p-6">
        {branchesUnavailable ? (
          <div
            role="status"
            className="mb-5 flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning/10 px-3.5 py-3 text-sm text-foreground"
          >
            <AlertCircle
              className="mt-0.5 size-4 shrink-0 text-warning"
              aria-hidden="true"
            />
            <div className="space-y-0.5">
              <p className="font-medium">School branch data unavailable</p>
              <p className="text-xs text-muted-foreground">
                Real branch and region data will load once the Spring Boot API is connected. Registration submission is disabled until then.
              </p>
            </div>
          </div>
        ) : null}

        <form
          onSubmit={(event) => {
            if (isPreview) {
              event.preventDefault();
              return;
            }
            void handleSubmit(submitValues)(event);
          }}
          noValidate
        >
          <fieldset
            disabled={formDisabled}
            className="min-w-0 space-y-5"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Full Name"
                htmlFor="reg-full-name"
                error={errors.fullName?.message}
              >
                <Input
                  id="reg-full-name"
                  autoComplete="name"
                  className="h-9 bg-background"
                  aria-invalid={!!errors.fullName}
                  aria-describedby={
                    errors.fullName ? "reg-full-name-error" : undefined
                  }
                  {...register("fullName")}
                />
              </FormField>

              <FormField
                label="Email Address"
                htmlFor="reg-email"
                error={errors.email?.message}
              >
                <Input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  className="h-9 bg-background"
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? "reg-email-error" : undefined}
                  {...register("email")}
                />
              </FormField>

              <FormField
                label="Mobile Number"
                htmlFor="reg-mobile"
                error={errors.mobileNumber?.message}
              >
                <Input
                  id="reg-mobile"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  maxLength={10}
                  className="h-9 bg-background"
                  aria-invalid={!!errors.mobileNumber}
                  aria-describedby={
                    errors.mobileNumber ? "reg-mobile-error" : undefined
                  }
                  {...register("mobileNumber")}
                />
              </FormField>

              <FormField
                label="Login ID"
                htmlFor="reg-login-id"
                error={errors.loginId?.message}
              >
                <Input
                  id="reg-login-id"
                  type="text"
                  autoComplete="username"
                  placeholder="Unique Login ID"
                  className="h-9 bg-background"
                  aria-invalid={!!errors.loginId}
                  aria-describedby={
                    errors.loginId ? "reg-login-id-error" : undefined
                  }
                  {...register("loginId")}
                />
              </FormField>

              <FormField
                label="School Branch"
                htmlFor="reg-branch"
                error={errors.branchId?.message}
              >
                <select
                  id="reg-branch"
                  className={selectCls}
                  disabled={branchesUnavailable || Boolean(singleBranch)}
                  aria-invalid={!!errors.branchId}
                  aria-describedby={
                    errors.branchId ? "reg-branch-error" : undefined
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
                      {!singleBranch ? (
                        <option value="">Select branch</option>
                      ) : null}
                      {registerableBranches.map((branch) => (
                        <option key={branch.id} value={branch.id}>
                          {branch.name}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </FormField>

              <FormField
                label="Password"
                htmlFor="reg-password"
                error={errors.password?.message}
              >
                <div className="relative">
                  <Input
                    id="reg-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    className="h-9 bg-background pr-10"
                    aria-invalid={!!errors.password}
                    aria-describedby={
                      errors.password
                        ? "reg-password-error reg-password-strength"
                        : "reg-password-strength"
                    }
                    {...register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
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
                htmlFor="reg-confirm-password"
                error={errors.confirmPassword?.message}
              >
                <div className="relative">
                  <Input
                    id="reg-confirm-password"
                    type={showConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    className="h-9 bg-background pr-10"
                    aria-invalid={!!errors.confirmPassword}
                    aria-describedby={
                      errors.confirmPassword
                        ? "reg-confirm-password-error"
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

              <div className="sm:col-span-2">
                <PasswordStrength
                  id="reg-password-strength"
                  password={watchedPassword}
                />
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <Label>Role</Label>
                  <p className="text-xs text-muted-foreground">
                    Select exactly one role authorized for the chosen branch.
                  </p>
                </div>
                <Badge variant="secondary">
                  {selectedRole ? ROLES[selectedRole].label : "None selected"}
                </Badge>
              </div>

              {assignableRoleIds.length === 0 ? (
                <p className="rounded-lg border bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
                  No roles can be assigned for the selected branch.
                </p>
              ) : (
                <div
                  role="radiogroup"
                  aria-label="Assign role"
                  aria-describedby={rolesError ? "reg-roles-error" : undefined}
                  className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
                >
                  {assignableRoleIds.map((roleId) => {
                    const role = ROLES[roleId];
                    const radioId = `reg-role-${roleId}`;
                    const checked = selectedRole === roleId;

                    return (
                      <div
                        key={roleId}
                        className="flex items-center gap-2.5 rounded-lg border bg-muted/20 px-3 py-2.5"
                      >
                        <input
                          id={radioId}
                          type="radio"
                          name="reg-role"
                          value={roleId}
                          checked={checked}
                          onChange={() => selectRole(roleId)}
                          className="size-4 shrink-0 cursor-pointer accent-primary disabled:cursor-not-allowed"
                        />
                        <Label
                          htmlFor={radioId}
                          className="cursor-pointer text-sm font-normal leading-snug"
                        >
                          {role.label}
                        </Label>
                      </div>
                    );
                  })}
                </div>
              )}

              {rolesError ? (
                <p
                  id="reg-roles-error"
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
                <div className="space-y-2.5">
                  <div className="space-y-0.5">
                    <Label htmlFor="reg-student-link">Linked Student</Label>
                    <p className="text-xs text-muted-foreground">
                      Link this login to a student record in the selected branch.
                    </p>
                  </div>
                  {branchStudents.length === 0 ? (
                    <p className="rounded-lg border bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
                      No students available
                    </p>
                  ) : (
                    <FormField
                      label="Student Record"
                      htmlFor="reg-student-link"
                      error={errors.studentId?.message}
                    >
                      <select
                        id="reg-student-link"
                        className={selectCls}
                        aria-invalid={!!errors.studentId}
                        aria-describedby={
                          errors.studentId ? "reg-student-link-error" : undefined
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
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <Label>Linked Students</Label>
                      <p className="text-xs text-muted-foreground">
                        Select one or more authorized student records for this parent or guardian.
                      </p>
                    </div>
                    <Badge variant="secondary">
                      {selectedLinkedStudentIds.length} selected
                    </Badge>
                  </div>
                  {linkableStudents.length === 0 ? (
                    <p className="rounded-lg border bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
                      No students available
                    </p>
                  ) : (
                    <div className="grid max-h-56 gap-2 overflow-y-auto rounded-lg border bg-muted/10 p-2.5 sm:grid-cols-2">
                      {linkableStudents.map((student) => {
                        const checkboxId = `reg-linked-student-${student.id}`;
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
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <Label>Assigned Regions</Label>
                      <p className="text-xs text-muted-foreground">
                        Select regions this regional head may access. Leave empty to deny branch access until assigned.
                      </p>
                    </div>
                    <Badge variant="secondary">
                      {selectedAssignedRegionIds.length} selected
                    </Badge>
                  </div>
                  {assignableRegions.length === 0 ? (
                    <p className="rounded-lg border bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
                      No regions available
                    </p>
                  ) : (
                    <div className="grid max-h-56 gap-2 overflow-y-auto rounded-lg border bg-muted/10 p-2.5 sm:grid-cols-2">
                      {assignableRegions.map((region) => {
                        const checkboxId = `reg-region-${region.id}`;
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

            {successMessage ? (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-success/20 bg-success/10 px-3 py-2 text-sm text-success"
              >
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                  {successMessage}
                </span>
                <Link
                  href="/settings/users"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "h-8 border-success/30 bg-background text-foreground hover:bg-accent",
                  )}
                >
                  View Users
                  <ArrowRight aria-hidden="true" />
                </Link>
              </div>
            ) : null}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="submit"
                disabled={formDisabled}
              >
                <UserPlus aria-hidden="true" />
                {pending ? "Registering..." : "Register user"}
              </Button>
            </div>
          </fieldset>
        </form>
      </CardContent>
    </Card>
  );
}
