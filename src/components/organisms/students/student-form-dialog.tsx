"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useFieldArray, useForm, useWatch, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Search, Trash2 } from "lucide-react";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Input } from "@/components/atoms/input";
import { FormField } from "@/components/molecules/form-field";
import { nativeSelectClassName } from "@/lib/native-select";
import { Label } from "@/components/atoms/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/molecules/dialog";
import {
  saveStudentAction,
  searchGuardiansAction,
} from "@/app/(dashboard)/students/actions";

import type { ActionResult } from "@/types/action-result";
import type { GuardianOption } from "@/types/students/student-service.types";
import {
  CLASS_NAMES,
  DEMO_BRANCHES,
  SECTIONS,
  STUDENT_CATEGORIES,
  studentSchema,
  type StudentInput,
} from "@/schemas/students/student.schema";
import type { Student } from "@/types/students/student.types";

const selectCls = nativeSelectClassName({
  variant: "field",
  invalid: "full",
});

function createEmptyGuardian() {
  return { id: crypto.randomUUID(), name: "", phone: "" };
}

function toDefaults(
  s: Student | null,
  initialValues?: Partial<StudentInput>,
): StudentInput {
  if (!s) {
    return {
      name: initialValues?.name ?? "",
      branch: initialValues?.branch ?? ("" as StudentInput["branch"]),
      className: initialValues?.className ?? CLASS_NAMES[0],
      section: initialValues?.section ?? "A",
      gender: initialValues?.gender ?? "Male",
      category: initialValues?.category ?? ("" as StudentInput["category"]),
      guardians:
        initialValues?.guardians && initialValues.guardians.length > 0
          ? initialValues.guardians.map((g) => ({
              id: g.id || crypto.randomUUID(),
              name: g.name,
              phone: g.phone,
            }))
          : [createEmptyGuardian()],
      status: initialValues?.status ?? "active",
    };
  }
  return {
    name: s.name,
    branch: s.branch ?? DEMO_BRANCHES[0],
    className: s.className,
    section: s.section,
    gender: s.gender,
    category: s.category ?? ("" as StudentInput["category"]),
    guardians:
      Array.isArray(s.guardians) && s.guardians.length > 0
        ? s.guardians.map((g) => ({ id: g.id, name: g.name, phone: g.phone }))
        : [createEmptyGuardian()],
    status: s.status,
  };
}



interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  student: Student | null;
  initialValues?: Partial<StudentInput>;
  onSubmitAction?: (values: StudentInput) => Promise<ActionResult>;
}

export function StudentFormDialog({
  open,
  onOpenChange,
  student,
  initialValues,
  onSubmitAction,
}: Props) {
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [guardianQuery, setGuardianQuery] = useState("");
  const [guardianOptions, setGuardianOptions] = useState<GuardianOption[]>([]);
  const [guardianCounts, setGuardianCounts] = useState<Record<string, number>>({});
  const [loadingGuardians, setLoadingGuardians] = useState(false);
  const [guardianSearchError, setGuardianSearchError] = useState<string | null>(null);
  const [guardianCountsError, setGuardianCountsError] = useState<string | null>(null);
  const [guardianRetryKey, setGuardianRetryKey] = useState(0);
  const [countsRetryKey, setCountsRetryKey] = useState(0);
  const submittingRef = useRef(false);

  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<StudentInput>({
    resolver: zodResolver(studentSchema),
    defaultValues: toDefaults(student, initialValues),
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "guardians",
    keyName: "fieldKey",
  });

  const watchedGuardians = useWatch({ control, name: "guardians" });
  const selectedGuardianIds = new Set(
    (watchedGuardians ?? []).map((item) => item?.id).filter(Boolean),
  );

  useEffect(() => {
    let cancelled = false;
    searchGuardiansAction("")
      .then((list) => {
        if (cancelled) return;
        const counts: Record<string, number> = {};
        for (const item of list) {
          counts[item.id] = item.studentCount;
        }
        setGuardianCounts(counts);
        setGuardianCountsError(null);
      })
      .catch(() => {
        if (cancelled) return;
        setGuardianCountsError("Could not load linked guardian counts.");
      });
    return () => {
      cancelled = true;
    };
  }, [countsRetryKey]);

  useEffect(() => {
    if (!pickerOpen) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoadingGuardians(true);
      setGuardianSearchError(null);
      searchGuardiansAction(guardianQuery)
        .then((list) => {
          if (cancelled) return;
          setGuardianOptions(list);
          setGuardianSearchError(null);
          setLoadingGuardians(false);
        })
        .catch(() => {
          if (cancelled) return;
          setGuardianOptions([]);
          setGuardianSearchError(
            "Could not search existing guardians. Please try again.",
          );
          setLoadingGuardians(false);
        });
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pickerOpen, guardianQuery, guardianRetryKey]);

  function handlePickExistingGuardian(option: GuardianOption) {
    if (selectedGuardianIds.has(option.id)) return;
    append({ id: option.id, name: option.name, phone: option.phone });
    setGuardianCounts((prev) => ({ ...prev, [option.id]: option.studentCount }));
    setPickerOpen(false);
    setGuardianQuery("");
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && (pending || submittingRef.current)) return;
    onOpenChange(nextOpen);
  }

  function submitValues(values: StudentInput) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setServerError(null);
    startTransition(async () => {
      try {
        const res = onSubmitAction
          ? await onSubmitAction(values)
          : await saveStudentAction(student?.id ?? null, values);
        if (res.ok) {
          onOpenChange(false);
          return;
        }
        if (res.fieldErrors) {
          let focused = false;
          for (const [key, message] of Object.entries(res.fieldErrors)) {
            setError(
              key as FieldPath<StudentInput>,
              { message },
              focused ? undefined : { shouldFocus: true },
            );
            focused = true;
          }
        }
        setServerError(res.message);
      } finally {
        submittingRef.current = false;
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{student ? "Edit student" : "Add student"}</DialogTitle>
          <DialogDescription>
            {student ? `Admission no. ${student.admissionNo}` : "Admission number is generated automatically."}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(event) => {
            void handleSubmit(submitValues)(event);
          }}
          noValidate
        >
          <fieldset disabled={pending} className="min-w-0 space-y-4">
          <FormField label="Full name" htmlFor="name" error={errors.name?.message}>
            <Input
              id="name"
              className="h-9 bg-background"
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? "name-error" : undefined}
              {...register("name")}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Branch" htmlFor="branch" error={errors.branch?.message}>
              {student ? (
                <>
                  <Input
                    id="branch"
                    value={student.branch ?? DEMO_BRANCHES[0]}
                    readOnly
                    aria-readonly="true"
                    className="h-9 bg-muted/40 text-muted-foreground"
                  />
                  <p className="text-xs text-muted-foreground">
                    Branch can only be changed through Transfer.
                  </p>
                </>
              ) : (
                <select
                  id="branch"
                  className={selectCls}
                  aria-invalid={!!errors.branch}
                  aria-describedby={errors.branch ? "branch-error" : undefined}
                  {...register("branch")}
                >
                  <option value="">Select branch</option>
                  {DEMO_BRANCHES.map((branch) => (
                    <option key={branch} value={branch}>
                      {branch}
                    </option>
                  ))}
                </select>
              )}
            </FormField>
            <FormField label="Class" htmlFor="className" error={errors.className?.message}>
              <select
                id="className"
                className={selectCls}
                aria-invalid={!!errors.className}
                aria-describedby={errors.className ? "className-error" : undefined}
                {...register("className")}
              >
                {CLASS_NAMES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Section" htmlFor="section" error={errors.section?.message}>
              <select
                id="section"
                className={selectCls}
                aria-invalid={!!errors.section}
                aria-describedby={errors.section ? "section-error" : undefined}
                {...register("section")}
              >
                {SECTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Gender" htmlFor="gender" error={errors.gender?.message}>
              <select
                id="gender"
                className={selectCls}
                aria-invalid={!!errors.gender}
                aria-describedby={errors.gender ? "gender-error" : undefined}
                {...register("gender")}
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </FormField>
            <FormField label="Status" htmlFor="status" error={errors.status?.message}>
              <select
                id="status"
                className={selectCls}
                aria-invalid={!!errors.status}
                aria-describedby={errors.status ? "status-error" : undefined}
                {...register("status")}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </FormField>
            <FormField label="Category" htmlFor="category" error={errors.category?.message}>
              <select
                id="category"
                className={selectCls}
                aria-invalid={!!errors.category}
                aria-describedby={errors.category ? "category-error" : undefined}
                {...register("category")}
              >
                <option value="">Select category</option>
                {STUDENT_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <Label>Guardians</Label>
                <p className="text-xs text-muted-foreground">
                  Editing a shared guardian&apos;s name or phone updates it for all linked students.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPickerOpen((prev) => !prev)}
                >
                  <Search aria-hidden="true" />
                  {pickerOpen ? "Hide existing" : "Choose existing"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => append(createEmptyGuardian())}
                >
                  <Plus aria-hidden="true" />
                  Add guardian
                </Button>
              </div>
            </div>

            {pickerOpen ? (
              <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    value={guardianQuery}
                    onChange={(event) => setGuardianQuery(event.target.value)}
                    placeholder="Search existing guardian by name or phone..."
                    aria-label="Search existing guardian"
                    className="h-9 bg-background pl-9"
                  />
                </div>
                {loadingGuardians ? (
                  <p className="py-2 text-center text-xs text-muted-foreground">
                    Searching guardians...
                  </p>
                ) : guardianSearchError ? (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/20 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                  >
                    <span>{guardianSearchError}</span>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => setGuardianRetryKey((prev) => prev + 1)}
                    >
                      Retry
                    </Button>
                  </div>
                ) : guardianOptions.length === 0 ? (
                  <p className="py-2 text-center text-xs text-muted-foreground">
                    No matching guardians found.
                  </p>
                ) : (
                  <ul className="max-h-40 divide-y divide-border overflow-y-auto rounded-md border bg-card">
                    {guardianOptions.map((option) => {
                      const alreadyAdded = selectedGuardianIds.has(option.id);
                      return (
                        <li
                          key={option.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-foreground">
                              {option.name}
                            </p>
                            <p className="text-xs tabular-nums text-muted-foreground">
                              {option.phone} · {option.studentCount}{" "}
                              {option.studentCount === 1 ? "student" : "students"}
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            disabled={alreadyAdded}
                            onClick={() => handlePickExistingGuardian(option)}
                          >
                            {alreadyAdded ? "Added" : "Select"}
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ) : null}

            {guardianCountsError ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/20 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                <span>{guardianCountsError}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => setCountsRetryKey((prev) => prev + 1)}
                >
                  Retry
                </Button>
              </div>
            ) : null}

            {fields.map((field, index) => {
              const nameId = `guardian-name-${index}`;
              const phoneId = `guardian-phone-${index}`;
              const nameError = errors.guardians?.[index]?.name?.message;
              const phoneError = errors.guardians?.[index]?.phone?.message;
              const currentId = watchedGuardians?.[index]?.id ?? field.id;
              const linkedCount = guardianCounts[currentId] ?? 0;
              const isShared = linkedCount > (student ? 1 : 0);

              return (
                <div
                  key={field.fieldKey}
                  className="space-y-3 rounded-lg border bg-muted/20 p-3"
                >
                  <input type="hidden" {...register(`guardians.${index}.id`)} />
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-muted-foreground">
                        Guardian {index + 1}
                      </span>
                      {isShared ? (
                        <Badge variant="secondary" className="rounded px-1.5 py-0 text-[10px] font-medium">
                          Shared
                        </Badge>
                      ) : null}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={fields.length <= 1}
                      onClick={() => remove(index)}
                      aria-label={`Remove guardian ${index + 1}`}
                      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 aria-hidden="true" />
                      Remove
                    </Button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <FormField label="Guardian name" htmlFor={nameId} error={nameError}>
                      <Input
                        id={nameId}
                        className="h-9 bg-background"
                        aria-invalid={!!nameError}
                        aria-describedby={nameError ? `${nameId}-error` : undefined}
                        {...register(`guardians.${index}.name`)}
                      />
                    </FormField>

                    <FormField label="Phone" htmlFor={phoneId} error={phoneError}>
                      <Input
                        id={phoneId}
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        className="h-9 bg-background"
                        aria-invalid={!!phoneError}
                        aria-describedby={phoneError ? `${phoneId}-error` : undefined}
                        {...register(`guardians.${index}.phone`)}
                      />
                    </FormField>
                  </div>
                </div>
              );
            })}

            {errors.guardians?.root?.message || errors.guardians?.message ? (
              <p role="alert" className="text-xs text-destructive">
                {errors.guardians?.root?.message ?? errors.guardians?.message}
              </p>
            ) : null}
          </div>

          {serverError ? (
            <p
              role="alert"
              className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {serverError}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving..." : student ? "Save changes" : "Add student"}
            </Button>
          </div>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}