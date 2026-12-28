"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2 } from "lucide-react";

import { Button } from "@/components/atoms/button";
import { Checkbox } from "@/components/atoms/checkbox";
import { Input } from "@/components/atoms/input";
import { Label } from "@/components/atoms/label";
import { FormField } from "@/components/molecules/form-field";
import {
  resetPasswordSchema,
  type ResetPasswordValues,
} from "@/schemas/auth/auth.schema";
import { authService } from "@/services/auth/auth.service";

export function ResetPasswordForm({ token }: { token?: string | null }) {
  const [showPassword, setShowPassword] = useState(false);
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const normalizedToken = token?.trim() ?? "";
  const missingToken = normalizedToken.length === 0;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  function submitValues(values: ResetPasswordValues) {
    if (submittingRef.current || missingToken) return;
    submittingRef.current = true;
    setServerError(null);
    setSuccessMessage(null);

    startTransition(async () => {
      try {
        const res = await authService.resetPassword(normalizedToken, values);
        if (res.ok) {
          setSuccessMessage(res.message);
          reset();
          return;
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
    <form
      onSubmit={(event) => {
        void handleSubmit(submitValues)(event);
      }}
      noValidate
    >
      <fieldset disabled={pending || missingToken} className="min-w-0 space-y-4">
        {missingToken ? (
          <p
            role="alert"
            className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-foreground"
          >
            This password reset link is missing a valid token. Request a new link from Forgot Password.
          </p>
        ) : null}

        <FormField
          label="New password"
          htmlFor="reset-password"
          error={errors.password?.message}
        >
          <Input
            id="reset-password"
            type={showPassword ? "text" : "password"}
            placeholder="Enter new password"
            autoComplete="new-password"
            className="h-9 bg-background"
            aria-invalid={!!errors.password}
            aria-describedby={
              errors.password ? "reset-password-error" : undefined
            }
            {...register("password")}
          />
        </FormField>

        <FormField
          label="Confirm new password"
          htmlFor="reset-confirm-password"
          error={errors.confirmPassword?.message}
        >
          <Input
            id="reset-confirm-password"
            type={showPassword ? "text" : "password"}
            placeholder="Re-enter new password"
            autoComplete="new-password"
            className="h-9 bg-background"
            aria-invalid={!!errors.confirmPassword}
            aria-describedby={
              errors.confirmPassword
                ? "reset-confirm-password-error"
                : undefined
            }
            {...register("confirmPassword")}
          />
        </FormField>

        <div className="flex items-center gap-2">
          <Checkbox
            id="reset-show-password"
            checked={showPassword}
            onCheckedChange={(checked) => setShowPassword(checked === true)}
          />
          <Label
            htmlFor="reset-show-password"
            className="cursor-pointer text-xs font-normal text-muted-foreground"
          >
            Show passwords
          </Label>
        </div>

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

        <Button
          type="submit"
          className="w-full"
          disabled={pending || missingToken}
        >
          {pending ? "Resetting..." : "Reset password"}
        </Button>

        <p className="text-center text-xs text-muted-foreground">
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
