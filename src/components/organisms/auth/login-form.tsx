"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/components/atoms/button";
import { Checkbox } from "@/components/atoms/checkbox";
import { Input } from "@/components/atoms/input";
import { Label } from "@/components/atoms/label";
import { FormField } from "@/components/molecules/form-field";
import { loginAction } from "@/app/(auth)/actions";
import { getPostLoginRoute } from "@/lib/auth-redirect";
import { loginSchema, type LoginValues } from "@/schemas/auth/auth.schema";

export function LoginForm() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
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

    startTransition(async () => {
      try {
        const res = await loginAction(values);
        if (res.ok) {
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
      <fieldset disabled={pending} className="min-w-0 space-y-4">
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
            className="h-9 bg-background"
            aria-invalid={!!errors.identifier}
            aria-describedby={
              errors.identifier ? "login-identifier-error" : undefined
            }
            {...register("identifier")}
          />
        </FormField>

        <div className="space-y-2">
          <FormField
            label="Password"
            htmlFor="login-password"
            error={errors.password?.message}
          >
            <Input
              id="login-password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter password"
              autoComplete="current-password"
              className="h-9 bg-background"
              aria-invalid={!!errors.password}
              aria-describedby={
                errors.password ? "login-password-error" : undefined
              }
              {...register("password")}
            />
          </FormField>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Checkbox
                id="login-show-password"
                checked={showPassword}
                onCheckedChange={(checked) => setShowPassword(checked === true)}
              />
              <Label
                htmlFor="login-show-password"
                className="cursor-pointer text-xs font-normal text-muted-foreground"
              >
                Show password
              </Label>
            </div>

            <Link
              href="/forgot-password"
              className="text-xs font-medium text-link underline-offset-2 hover:text-link-hover hover:underline"
            >
              Forgot password?
            </Link>
          </div>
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
          {pending ? "Signing in..." : "Sign in"}
        </Button>
      </fieldset>
    </form>
  );
}
