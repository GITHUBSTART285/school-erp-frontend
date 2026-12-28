"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2 } from "lucide-react";

import { Button } from "@/components/atoms/button";
import { Input } from "@/components/atoms/input";
import { FormField } from "@/components/molecules/form-field";
import {
  forgotPasswordSchema,
  type ForgotPasswordValues,
} from "@/schemas/auth/auth.schema";
import { authService } from "@/services/auth/auth.service";

export function ForgotPasswordForm() {
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  function submitValues(values: ForgotPasswordValues) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setServerError(null);
    setSuccessMessage(null);

    startTransition(async () => {
      try {
        const res = await authService.forgotPassword(values);
        if (res.ok) {
          setSuccessMessage(res.message);
          reset();
          return;
        }
        setServerError(res.message);
      } catch {
        setServerError("Could not request password reset. Please try again.");
      } finally {
        submittingRef.current = false;
      }
    });
  }

  return (
    <form
      onSubmit={(event) => {
        void handleSubmit(submitValues)(event);
      }}
      noValidate
    >
      <fieldset disabled={pending} className="min-w-0 space-y-4">
        <FormField
          label="Email address"
          htmlFor="forgot-email"
          error={errors.email?.message}
        >
          <Input
            id="forgot-email"
            type="email"
            placeholder="name@school.com"
            autoComplete="email"
            className="h-9 bg-background"
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? "forgot-email-error" : undefined}
            {...register("email")}
          />
        </FormField>

        {serverError ? (
          <p
            role="alert"
            className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {serverError}
          </p>
        ) : null}

        {successMessage ? (
          <p
            role="status"
            className="flex items-start gap-2 rounded-lg border border-success/20 bg-success/10 px-3 py-2 text-sm text-success"
          >
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{successMessage}</span>
          </p>
        ) : null}

        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Sending..." : "Send reset link"}
        </Button>

        <p className="text-center text-xs text-muted-foreground">
          Remembered your password?{" "}
          <Link
            href="/login"
            className="font-medium text-link underline-offset-2 hover:text-link-hover hover:underline"
          >
            Back to sign in
          </Link>
        </p>
      </fieldset>
    </form>
  );
}
