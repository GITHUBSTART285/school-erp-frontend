"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/atoms/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { saveStudentAction } from "@/app/(dashboard)/students/actions";
import { CLASS_NAMES, SECTIONS, studentSchema, type StudentInput } from "@/features/students/schemas/student.schema";
import type { Student } from "@/features/students/types/student.types";

const inputCls =
  "h-9 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-blue-500/40 aria-invalid:border-red-500";

function toDefaults(s: Student | null): StudentInput {
  if (!s) {
    return {
      name: "",
      className: CLASS_NAMES[0],
      section: "A",
      gender: "Male",
      guardian: "",
      phone: "",
      status: "active",
    };
  }
  return {
    name: s.name,
    className: s.className,
    section: s.section as StudentInput["section"],
    gender: s.gender,
    guardian: s.guardian,
    phone: s.phone,
    status: s.status,
  };
}

function Field({ label, htmlFor, error, children }: { label: string; htmlFor: string; error?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  student: Student | null;
}

export function StudentFormDialog({ open, onOpenChange, student }: Props) {
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<StudentInput>({
    resolver: zodResolver(studentSchema),
    defaultValues: toDefaults(student),
  });

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const res = await saveStudentAction(student?.id ?? null, values);
      if (res.ok) {
        onOpenChange(false);
        return;
      }
      if (res.fieldErrors) {
        for (const [key, message] of Object.entries(res.fieldErrors)) {
          setError(key as keyof StudentInput, { message });
        }
      }
      setServerError(res.message);
    });
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{student ? "Edit student" : "Add student"}</DialogTitle>
          <DialogDescription>
            {student ? `Admission no. ${student.admissionNo}` : "Admission number is generated automatically."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <Field label="Full name" htmlFor="name" error={errors.name?.message}>
            <input id="name" className={inputCls} aria-invalid={!!errors.name} {...register("name")} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Class" htmlFor="className" error={errors.className?.message}>
              <select id="className" className={inputCls} {...register("className")}>
                {CLASS_NAMES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Section" htmlFor="section" error={errors.section?.message}>
              <select id="section" className={inputCls} {...register("section")}>
                {SECTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Gender" htmlFor="gender" error={errors.gender?.message}>
              <select id="gender" className={inputCls} {...register("gender")}>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </Field>
            <Field label="Status" htmlFor="status" error={errors.status?.message}>
              <select id="status" className={inputCls} {...register("status")}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </Field>
          </div>

          <Field label="Guardian name" htmlFor="guardian" error={errors.guardian?.message}>
            <input id="guardian" className={inputCls} aria-invalid={!!errors.guardian} {...register("guardian")} />
          </Field>

          <Field label="Phone" htmlFor="phone" error={errors.phone?.message}>
            <input
              id="phone"
              inputMode="numeric"
              maxLength={10}
              className={inputCls}
              aria-invalid={!!errors.phone}
              {...register("phone")}
            />
          </Field>

          {serverError ? (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {serverError}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving..." : student ? "Save changes" : "Add student"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}