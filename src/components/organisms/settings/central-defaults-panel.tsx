"use client";

import { useRef, useState, useTransition } from "react";
import { useForm, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { updateCentralSettingsAction } from "@/app/(dashboard)/settings/school-config/actions";
import { Button } from "@/components/atoms/button";
import { Card } from "@/components/atoms/card";
import { Input } from "@/components/atoms/input";
import { Separator } from "@/components/atoms/separator";
import { FormField } from "@/components/molecules/form-field";
import { nativeSelectClassName } from "@/lib/native-select";
import {
  DATE_FORMATS,
  EDUCATION_BOARDS,
  WEEK_START_DAYS,
  centralSchoolSettingsSchema,
  type CentralSchoolSettingsInput,
} from "@/schemas/settings/school-config.schema";
import type { SchoolConfigSnapshot } from "@/types/settings/school-config.types";

const selectCls = nativeSelectClassName({
  variant: "field",
  disabledStyle: "default",
});

export function CentralDefaultsPanel({
  settings,
  onSuccess,
}: {
  settings: SchoolConfigSnapshot["settings"];
  onSuccess: (message: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CentralSchoolSettingsInput>({
    resolver: zodResolver(centralSchoolSettingsSchema),
    defaultValues: {
      educationBoard: settings.educationBoard,
      dateFormat: settings.dateFormat,
      weekStartDay: settings.weekStartDay,
      attendanceCutOffTime: settings.attendanceCutOffTime,
    },
  });

  function submitValues(values: CentralSchoolSettingsInput) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setServerError(null);
    startTransition(async () => {
      try {
        const res = await updateCentralSettingsAction(values);
        if (res.ok) {
          onSuccess(res.message);
          return;
        }
        if (res.fieldErrors) {
          for (const [k, msg] of Object.entries(res.fieldErrors)) {
            setError(k as FieldPath<CentralSchoolSettingsInput>, { message: msg });
          }
        }
        setServerError(res.message);
      } catch {
        setServerError("Could not save settings. Please try again.");
      } finally {
        submittingRef.current = false;
      }
    });
  }

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="border-b px-5 py-3.5">
        <h2 className="text-sm font-semibold">Central School Defaults</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Timezone ({settings.timezone}) and currency ({settings.currency}) are fixed centrally for India operations.
        </p>
      </div>
      <form
        onSubmit={(event) => {
          void handleSubmit(submitValues)(event);
        }}
        noValidate
        className="p-5"
      >
        <fieldset disabled={pending} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Default Education Board"
              htmlFor="cfg-board"
              error={errors.educationBoard?.message}
            >
              <select id="cfg-board" className={selectCls} {...register("educationBoard")}>
                {EDUCATION_BOARDS.map((board) => (
                  <option key={board} value={board}>
                    {board}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              label="Date Format"
              htmlFor="cfg-date-format"
              error={errors.dateFormat?.message}
            >
              <select id="cfg-date-format" className={selectCls} {...register("dateFormat")}>
                {DATE_FORMATS.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {fmt}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              label="Week Start Day"
              htmlFor="cfg-week-start"
              error={errors.weekStartDay?.message}
            >
              <select id="cfg-week-start" className={selectCls} {...register("weekStartDay")}>
                {WEEK_START_DAYS.map((day) => (
                  <option key={day} value={day}>
                    {day}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              label="Attendance Cut-Off Time (24h)"
              htmlFor="cfg-cutoff"
              error={errors.attendanceCutOffTime?.message}
            >
              <Input
                id="cfg-cutoff"
                type="time"
                className="h-9 bg-background tabular-nums"
                {...register("attendanceCutOffTime")}
              />
            </FormField>
          </div>

          {serverError ? (
            <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {serverError}
            </p>
          ) : null}

          <Separator />

          <div className="flex justify-end">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving..." : "Save Central Defaults"}
            </Button>
          </div>
        </fieldset>
      </form>
    </Card>
  );
}
