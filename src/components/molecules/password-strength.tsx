"use client";

import { Check, Circle } from "lucide-react";

import { cn } from "@/lib/utils";

type PasswordRule = {
  id: string;
  label: string;
  met: boolean;
};

export function getPasswordRules(password: string): PasswordRule[] {
  return [
    { id: "length", label: "At least 8 characters", met: password.length >= 8 },
    { id: "upper", label: "One uppercase letter (A-Z)", met: /[A-Z]/.test(password) },
    { id: "lower", label: "One lowercase letter (a-z)", met: /[a-z]/.test(password) },
    { id: "number", label: "One number (0-9)", met: /\d/.test(password) },
    {
      id: "special",
      label: "One special character",
      met: /[^A-Za-z0-9]/.test(password),
    },
  ];
}

function getStrengthMeta(score: number): {
  label: string;
  bars: number;
  barClass: string;
  textClass: string;
} {
  if (score === 0) {
    return {
      label: "Enter a password",
      bars: 0,
      barClass: "bg-muted",
      textClass: "text-muted-foreground",
    };
  }
  if (score <= 2) {
    return {
      label: "Weak",
      bars: 1,
      barClass: "bg-destructive",
      textClass: "text-destructive",
    };
  }
  if (score === 3) {
    return {
      label: "Fair",
      bars: 2,
      barClass: "bg-warning",
      textClass: "text-warning",
    };
  }
  if (score === 4) {
    return {
      label: "Good",
      bars: 3,
      barClass: "bg-info",
      textClass: "text-info",
    };
  }
  return {
    label: "Strong",
    bars: 4,
    barClass: "bg-success",
    textClass: "text-success",
  };
}

export function PasswordStrength({
  password,
  id,
}: {
  password: string;
  id?: string;
}) {
  const rules = getPasswordRules(password);
  const score = password.length === 0 ? 0 : rules.filter((r) => r.met).length;
  const meta = getStrengthMeta(score);

  return (
    <div
      id={id}
      className="space-y-2.5 rounded-lg border bg-muted/25 p-3"
      aria-live="polite"
    >
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-muted-foreground">
            Password strength
          </span>
          <span className={cn("font-semibold", meta.textClass)}>
            {meta.label}
          </span>
        </div>
        <div
          className="grid grid-cols-4 gap-1.5"
          role="progressbar"
          aria-label="Password strength"
          aria-valuemin={0}
          aria-valuemax={4}
          aria-valuenow={meta.bars}
          aria-valuetext={meta.label}
        >
          {[1, 2, 3, 4].map((segment) => (
            <span
              key={segment}
              className={cn(
                "h-1.5 rounded-full transition-colors",
                segment <= meta.bars ? meta.barClass : "bg-border",
              )}
            />
          ))}
        </div>
      </div>

      <ul className="grid gap-1 sm:grid-cols-2">
        {rules.map((rule) => (
          <li
            key={rule.id}
            className={cn(
              "flex items-center gap-1.5 text-[11px] leading-snug transition-colors",
              rule.met ? "text-success" : "text-muted-foreground",
            )}
          >
            {rule.met ? (
              <Check className="size-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Circle
                className="size-3 shrink-0 opacity-60"
                aria-hidden="true"
              />
            )}
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
