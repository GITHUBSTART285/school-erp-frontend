"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Loader2 } from "lucide-react";

import { Button } from "@/components/atoms/button";
import { Checkbox } from "@/components/atoms/checkbox";
import { Input } from "@/components/atoms/input";
import { Label } from "@/components/atoms/label";
import { FormField } from "@/components/molecules/form-field";
import { loginAction } from "@/app/(auth)/actions";
import { getPostLoginRoute } from "@/lib/auth-redirect";
import { loginSchema, type LoginValues } from "@/schemas/auth/auth.schema";

const fieldInputCls =
  "h-11 rounded-lg border-[#d6cbb5] bg-white px-3.5 text-sm text-[#0b1a44] placeholder:text-slate-400 transition-colors focus-visible:border-[#04153d] focus-visible:ring-3 focus-visible:ring-[#04153d]/12";

export function LoginForm() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "" },
  });

  function submitValues(values: LoginValues) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setServerError(null);
    setSuccessMessage(null);

    startTransition(async () => {
      try {
        const res = await loginAction(values);
        if (res.ok) {
          setSuccessMessage("Signed in successfully. Redirecting...");
          router.replace(getPostLoginRoute(res.user));
          router.refresh();
          return;
        }
        setServerError(res.message);
      } catch {
        setServerError(
          "Authentication service is not connected yet. Please try again once the backend is available.",
        );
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
      <fieldset disabled={pending} className="min-w-0 space-y-5">
        <FormField
          label="Email or Login ID"
          htmlFor="login-identifier"
          error={errors.identifier?.message}
        >
          <Input
            id="login-identifier"
            type="text"
            placeholder="name@school.com or Login ID"
            autoComplete="username"
            className={fieldInputCls}
            aria-invalid={!!errors.identifier}
            aria-describedby={
              errors.identifier ? "login-identifier-error" : undefined
            }
            {...register("identifier")}
          />
        </FormField>

        <div className="space-y-3.5">
          <FormField
            label="Password"
            htmlFor="login-password"
            error={errors.password?.message}
          >
            <div className="relative">
              <Input
                id="login-password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                autoComplete="current-password"
                className={`${fieldInputCls} pr-11`}
                aria-invalid={!!errors.password}
                aria-describedby={
                  errors.password ? "login-password-error" : undefined
                }
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-[#475569] transition-colors hover:bg-[#04153d]/5 hover:text-[#0b1a44] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#04153d] disabled:pointer-events-none disabled:opacity-50"
              >
                {showPassword ? (
                  <EyeOff className="size-4" aria-hidden="true" />
                ) : (
                  <Eye className="size-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </FormField>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-2">
              <Checkbox
                id="login-remember-me"
                checked={rememberMe}
                onCheckedChange={(checked) => setRememberMe(checked === true)}
              />
              <Label
                htmlFor="login-remember-me"
                className="cursor-pointer text-xs font-normal text-[#475569]"
              >
                Remember me
              </Label>
            </div>

            <Link
              href="/forgot-password"
              className="text-xs font-semibold text-[#04153d] underline-offset-4 transition-colors hover:text-[#b07d35] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#04153d]"
            >
              Forgot Password?
            </Link>
          </div>
        </div>

        {serverError ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            {serverError}
          </p>
        ) : null}

        {successMessage ? (
          <p
            role="status"
            className="rounded-lg border border-emerald-800/20 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900"
          >
            {successMessage}
          </p>
        ) : null}

        <Button
          type="submit"
          size="lg"
          className="h-11 w-full rounded-lg border border-[#04153d] bg-[#04153d] text-sm font-semibold tracking-wide text-white transition-colors hover:bg-[#0b235c] focus-visible:ring-3 focus-visible:ring-[#d9a35b]/55"
          disabled={pending}
        >
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Signing In...
            </>
          ) : (
            "Sign In"
          )}
        </Button>
      </fieldset>
    </form>
  );
}
