"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useForm, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, ShieldCheck } from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { Button, buttonVariants } from "@/components/atoms/button";
import { Checkbox } from "@/components/atoms/checkbox";
import { Input } from "@/components/atoms/input";
import { Label } from "@/components/atoms/label";
import { FormField } from "@/components/molecules/form-field";
import { initialSetupAction } from "@/app/(auth)/actions";
import { ROLES } from "@/constants/rbac";
import { cn } from "@/lib/utils";
import {
  INITIAL_SUPER_ADMIN_ROLE,
  initialSetupSchema,
  type InitialSetupInput,
} from "@/schemas/auth/initial-setup.schema";

export function InitialSetupForm() {
  const [showPassword, setShowPassword] = useState(false);
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [createdLoginId, setCreatedLoginId] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<InitialSetupInput>({
    resolver: zodResolver(initialSetupSchema),
    defaultValues: {
      fullName: "",
      email: "",
      mobileNumber: "",
      loginId: "",
      password: "",
      confirmPassword: "",
      role: INITIAL_SUPER_ADMIN_ROLE,
    },
  });

  function submitValues(values: InitialSetupInput) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setServerError(null);

    const payload = {
      fullName: values.fullName,
      email: values.email,
      mobileNumber: values.mobileNumber,
      loginId: values.loginId,
      password: values.password,
      role: INITIAL_SUPER_ADMIN_ROLE,
    };

    startTransition(async () => {
      try {
        const res = await initialSetupAction({
          ...payload,
          confirmPassword: values.confirmPassword,
        });
        if (res.ok) {
          setCreatedLoginId(res.loginId ?? values.loginId);
          return;
        }
        if (res.fieldErrors) {
          let focused = false;
          for (const [key, message] of Object.entries(res.fieldErrors)) {
            setError(
              key as FieldPath<InitialSetupInput>,
              { message },
              focused ? undefined : { shouldFocus: true },
            );
            focused = true;
          }
        }
        setServerError(res.message);
      } catch {
        setServerError(
          "Initial setup service is not connected yet. No Super Admin account was created.",
        );
      } finally {
        submittingRef.current = false;
      }
    });
  }

  if (createdLoginId) {
    return (
      <div className="space-y-4 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-success/10 text-success">
          <CheckCircle2 className="size-6" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-semibold text-foreground">
            Super Admin account created (development mode)
          </p>
          <p className="text-xs text-muted-foreground">
            Sign in using Login ID{" "}
            <span className="font-mono font-semibold text-foreground">
              {createdLoginId}
            </span>{" "}
            and the password you chose.
          </p>
        </div>
        <Link href="/login" className={cn(buttonVariants(), "w-full")}>
          Go to Sign in
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={(event) => {
        void handleSubmit(submitValues)(event);
      }}
      noValidate
    >
      <fieldset disabled={pending} className="min-w-0 space-y-4">
        <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2">
          <span className="text-xs font-medium text-muted-foreground">
            Assigned Role
          </span>
          <Badge variant="secondary" className="gap-1 font-semibold">
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            {ROLES[INITIAL_SUPER_ADMIN_ROLE].label}
          </Badge>
        </div>

        <input type="hidden" {...register("role")} />

        <FormField
          label="Full Name"
          htmlFor="setup-full-name"
          error={errors.fullName?.message}
        >
          <Input
            id="setup-full-name"
            type="text"
            placeholder="Enter full name"
            autoComplete="name"
            className="h-9 bg-background"
            aria-invalid={!!errors.fullName}
            aria-describedby={
              errors.fullName ? "setup-full-name-error" : undefined
            }
            {...register("fullName")}
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Email Address"
            htmlFor="setup-email"
            error={errors.email?.message}
          >
            <Input
              id="setup-email"
              type="email"
              placeholder="name@school.com"
              autoComplete="email"
              className="h-9 bg-background"
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? "setup-email-error" : undefined}
              {...register("email")}
            />
          </FormField>

          <FormField
            label="Mobile Number"
            htmlFor="setup-mobile"
            error={errors.mobileNumber?.message}
          >
            <Input
              id="setup-mobile"
              type="tel"
              inputMode="numeric"
              placeholder="10-digit mobile"
              autoComplete="tel"
              maxLength={10}
              className="h-9 bg-background"
              aria-invalid={!!errors.mobileNumber}
              aria-describedby={
                errors.mobileNumber ? "setup-mobile-error" : undefined
              }
              {...register("mobileNumber")}
            />
          </FormField>
        </div>

        <FormField
          label="Login ID"
          htmlFor="setup-login-id"
          error={errors.loginId?.message}
        >
          <Input
            id="setup-login-id"
            type="text"
            placeholder="Choose a unique Login ID"
            autoComplete="username"
            className="h-9 bg-background"
            aria-invalid={!!errors.loginId}
            aria-describedby={
              errors.loginId ? "setup-login-id-error" : undefined
            }
            {...register("loginId")}
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Password"
            htmlFor="setup-password"
            error={errors.password?.message}
          >
            <Input
              id="setup-password"
              type={showPassword ? "text" : "password"}
              placeholder="Create strong password"
              autoComplete="new-password"
              className="h-9 bg-background"
              aria-invalid={!!errors.password}
              aria-describedby={
                errors.password ? "setup-password-error" : "setup-password-hint"
              }
              {...register("password")}
            />
          </FormField>

          <FormField
            label="Confirm Password"
            htmlFor="setup-confirm-password"
            error={errors.confirmPassword?.message}
          >
            <Input
              id="setup-confirm-password"
              type={showPassword ? "text" : "password"}
              placeholder="Re-enter password"
              autoComplete="new-password"
              className="h-9 bg-background"
              aria-invalid={!!errors.confirmPassword}
              aria-describedby={
                errors.confirmPassword
                  ? "setup-confirm-password-error"
                  : undefined
              }
              {...register("confirmPassword")}
            />
          </FormField>
        </div>

        <p id="setup-password-hint" className="text-xs text-muted-foreground">
          Use 8+ characters with uppercase, lowercase, a number, and a special character.
        </p>

        <div className="flex items-center gap-2">
          <Checkbox
            id="setup-show-password"
            checked={showPassword}
            onCheckedChange={(checked) => setShowPassword(checked === true)}
          />
          <Label
            htmlFor="setup-show-password"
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

        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Submitting..." : "Create Super Admin Account"}
        </Button>

        <p className="text-center text-xs text-muted-foreground">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-link underline-offset-2 hover:text-link-hover hover:underline"
          >
            Sign in
          </Link>
        </p>
      </fieldset>
    </form>
  );
}
