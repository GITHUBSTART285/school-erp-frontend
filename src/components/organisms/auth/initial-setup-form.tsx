"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
} from "lucide-react";

import { initialSetupAction } from "@/app/(auth)/actions";
import { Button, buttonVariants } from "@/components/atoms/button";
import { Input } from "@/components/atoms/input";
import { FormField } from "@/components/molecules/form-field";
import { PasswordStrength } from "@/components/molecules/password-strength";
import { cn } from "@/lib/utils";
import {
  INITIAL_SUPER_ADMIN_ROLE,
  initialSetupSchema,
  type InitialSetupInput,
} from "@/schemas/auth/initial-setup.schema";

const fieldInputCls =
  "h-11 rounded-lg border-[#d6cbb5] bg-white px-3.5 text-sm text-[#0b1a44] placeholder:text-slate-400 transition-colors focus-visible:border-[#04153d] focus-visible:ring-3 focus-visible:ring-[#04153d]/12";

const eyeToggleCls =
  "absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-[#475569] transition-colors hover:bg-[#04153d]/5 hover:text-[#0b1a44] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#04153d] disabled:pointer-events-none disabled:opacity-50";

type InitialSetupFormProps = {
  setupDisabled?: boolean;
};

export function InitialSetupForm({
  setupDisabled = false,
}: InitialSetupFormProps) {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [createdLoginId, setCreatedLoginId] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<InitialSetupInput>({
    resolver: zodResolver(initialSetupSchema),
    mode: "onTouched",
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

  const watchedPassword = useWatch({ control, name: "password" }) ?? "";

  useEffect(() => {
    if (!createdLoginId) return;
    const timer = window.setTimeout(() => {
      router.replace("/login?setup=complete");
      router.refresh();
    }, 900);
    return () => window.clearTimeout(timer);
  }, [createdLoginId, router]);

  function submitValues(values: InitialSetupInput) {
    if (submittingRef.current || setupDisabled) return;
    submittingRef.current = true;
    setServerError(null);

    startTransition(async () => {
      try {
        const res = await initialSetupAction({
          fullName: values.fullName,
          email: values.email,
          mobileNumber: values.mobileNumber,
          loginId: values.loginId,
          password: values.password,
          confirmPassword: values.confirmPassword,
          role: INITIAL_SUPER_ADMIN_ROLE,
        });

        if (res.ok) {
          setCreatedLoginId(res.loginId ?? values.loginId.trim());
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
      <div
        role="status"
        className="space-y-5 rounded-xl border border-emerald-800/20 bg-emerald-50 p-6 text-center"
      >
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="size-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-[Georgia,'Times_New_Roman',Times,serif] text-xl font-bold text-[#0b1a44]">
            Super Admin Account Created
          </h2>
          <p className="text-sm leading-relaxed text-[#475569]">
            Primary administrator ready for Login ID{" "}
            <span className="rounded border border-emerald-800/20 bg-white px-2 py-0.5 font-mono text-xs font-semibold text-[#0b1a44]">
              {createdLoginId}
            </span>
            . Redirecting you to Sign In...
          </p>
        </div>
        <Link
          href="/login?setup=complete"
          className={cn(
            buttonVariants({ size: "lg" }),
            "h-11 w-full rounded-lg border border-[#04153d] bg-[#04153d] font-semibold text-white hover:bg-[#0b235c]",
          )}
        >
          Go to Sign In
          <ArrowRight aria-hidden="true" />
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={(event) => {
        if (setupDisabled) {
          event.preventDefault();
          return;
        }
        void handleSubmit(submitValues)(event);
      }}
      noValidate
    >
      <fieldset
        disabled={pending || setupDisabled}
        className="min-w-0 space-y-6"
      >
        <input type="hidden" {...register("role")} />

        {/* Section 1: Administrator Identity */}
        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="font-[Georgia,'Times_New_Roman',Times,serif] text-xs font-semibold tracking-[0.12em] text-[#b07d35]">
              01
            </span>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#475569]">
              Administrator Identity
            </p>
            <span aria-hidden="true" className="h-px flex-1 bg-[#efe7d8]" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <FormField
                label="Full Name"
                htmlFor="setup-full-name"
                error={errors.fullName?.message}
              >
                <Input
                  id="setup-full-name"
                  type="text"
                  placeholder="Enter administrator's full name"
                  autoComplete="name"
                  className={fieldInputCls}
                  aria-invalid={!!errors.fullName}
                  aria-describedby={
                    errors.fullName ? "setup-full-name-error" : undefined
                  }
                  {...register("fullName")}
                />
              </FormField>
            </div>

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
                className={fieldInputCls}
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
                placeholder="10-digit mobile number"
                autoComplete="tel"
                maxLength={10}
                className={`${fieldInputCls} tabular-nums`}
                aria-invalid={!!errors.mobileNumber}
                aria-describedby={
                  errors.mobileNumber ? "setup-mobile-error" : undefined
                }
                {...register("mobileNumber")}
              />
            </FormField>

            <div className="sm:col-span-2">
              <FormField
                label="Login ID"
                htmlFor="setup-login-id"
                error={errors.loginId?.message}
              >
                <Input
                  id="setup-login-id"
                  type="text"
                  placeholder="Choose a unique Login ID (e.g. SUPERADMIN)"
                  autoComplete="username"
                  className={fieldInputCls}
                  aria-invalid={!!errors.loginId}
                  aria-describedby={
                    errors.loginId ? "setup-login-id-error" : undefined
                  }
                  {...register("loginId")}
                />
              </FormField>
            </div>
          </div>
        </div>

        {/* Section 2: Security Credentials */}
        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="font-[Georgia,'Times_New_Roman',Times,serif] text-xs font-semibold tracking-[0.12em] text-[#b07d35]">
              02
            </span>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#475569]">
              Access Credentials
            </p>
            <span aria-hidden="true" className="h-px flex-1 bg-[#efe7d8]" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Password"
              htmlFor="setup-password"
              error={errors.password?.message}
            >
              <div className="relative">
                <Input
                  id="setup-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Create a strong password"
                  autoComplete="new-password"
                  className={`${fieldInputCls} pr-11`}
                  aria-invalid={!!errors.password}
                  aria-describedby={
                    errors.password
                      ? "setup-password-error setup-password-strength"
                      : "setup-password-strength"
                  }
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className={eyeToggleCls}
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
              htmlFor="setup-confirm-password"
              error={errors.confirmPassword?.message}
            >
              <div className="relative">
                <Input
                  id="setup-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Re-enter password"
                  autoComplete="new-password"
                  className={`${fieldInputCls} pr-11`}
                  aria-invalid={!!errors.confirmPassword}
                  aria-describedby={
                    errors.confirmPassword
                      ? "setup-confirm-password-error"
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
                  className={eyeToggleCls}
                >
                  {showConfirmPassword ? (
                    <EyeOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Eye className="size-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </FormField>
          </div>

          <PasswordStrength
            id="setup-password-strength"
            password={watchedPassword}
          />
        </div>

        {serverError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        ) : null}

        <div className="space-y-3 pt-1">
          <Button
            type="submit"
            size="lg"
            className="h-11 w-full rounded-lg border border-[#1d4ed8] bg-[#1d4ed8] text-sm font-semibold tracking-wide text-white transition-colors hover:bg-[#1e40af] focus-visible:ring-3 focus-visible:ring-[#1d4ed8]/30"
            disabled={pending || setupDisabled}
          >
            {pending ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Creating Account...
              </>
            ) : (
              <>
                <ShieldCheck className="size-4" aria-hidden="true" />
                Create Super Admin Account
              </>
            )}
          </Button>

          <p className="text-center text-xs text-[#475569]">
            Already have an administrator account?{" "}
            <Link
              href="/login"
              className="font-semibold text-[#04153d] underline-offset-4 transition-colors hover:text-[#b07d35] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#04153d]"
            >
              Sign In
            </Link>
          </p>
        </div>
      </fieldset>
    </form>
  );
}
