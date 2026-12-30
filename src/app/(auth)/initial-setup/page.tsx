import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";

import { buttonVariants } from "@/components/atoms/button";
import { Skeleton } from "@/components/atoms/skeleton";
import { InitialSetupForm } from "@/components/organisms/auth/initial-setup-form";
import {
  AuthSplitShell,
  type EditorialHighlight,
} from "@/components/templates/auth-split-shell";
import { cn } from "@/lib/utils";
import {
  hasDevSuperAdmin,
  isDevAuthEnabled,
} from "@/services/dev/dev-auth.store";

export const metadata: Metadata = {
  title: "Initial Setup",
  robots: { index: false, follow: false },
};

const ONBOARDING_STEPS: readonly EditorialHighlight[] = [
  {
    index: "I",
    title: "Administrator Identity",
    description:
      "Register the school's primary administrator name, verified contact details, and unique Login ID.",
  },
  {
    index: "II",
    title: "Security Credentials",
    description:
      "Create a strong password meeting every institutional complexity requirement.",
  },
  {
    index: "III",
    title: "Permanent Setup Lock",
    description:
      "Once provisioned with SUPER_GROUP_ADMIN authority, initial registration locks permanently.",
  },
];

async function InitialSetupContent() {
  await connection();
  const devMode = isDevAuthEnabled();
  const alreadyConfigured = devMode && hasDevSuperAdmin();
  const footerText = devMode
    ? "Development Environment · One-Time Local Bootstrap"
    : "Production Environment · Backend Bootstrap Required";

  if (alreadyConfigured) {
    return (
      <AuthSplitShell
        variant="setup"
        eyebrow="One-Time Onboarding"
        headline="Setup Complete,"
        headlineAccent="Secured."
        intro="Initial setup is available only before the first Super Admin account exists. Your school's primary administrator is already active."
        highlightsLabel="Provisioning Lifecycle"
        highlights={ONBOARDING_STEPS}
        footerText={footerText}
      >
        <div className="overflow-hidden rounded-2xl border border-[#e3d9c6] bg-white shadow-[0_18px_48px_rgba(4,21,61,0.08)]">
          <div
            aria-hidden="true"
            className="h-1 w-full bg-gradient-to-r from-[#04153d] via-[#04153d] to-[#d9a35b]"
          />

          <div className="mx-auto max-w-md space-y-6 p-8 text-center sm:p-10">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full border border-emerald-700/20 bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="size-7" aria-hidden="true" />
            </div>

            <div className="space-y-2.5">
              <span className="inline-flex items-center rounded-full border border-[#d9a35b] bg-[#d9a35b]/12 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#0b1a44]">
                Registration Locked
              </span>
              <h1 className="font-[Georgia,'Times_New_Roman',Times,serif] text-2xl font-bold leading-tight tracking-tight text-[#0b1a44] sm:text-[1.75rem]">
                Initial Setup Already Complete
              </h1>
              <p className="text-sm leading-relaxed text-[#475569]">
                A Super / Group Admin account has already been established for Shri M. Raizada Global School. One-time initial registration cannot be repeated.
              </p>
            </div>

            <Link
              href="/login"
              className={cn(
                buttonVariants({ size: "lg" }),
                "h-11 w-full rounded-lg border border-[#04153d] bg-[#04153d] font-semibold text-white hover:bg-[#0b235c]",
              )}
            >
              Proceed to Sign In
              <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>
      </AuthSplitShell>
    );
  }

  return (
    <AuthSplitShell
      variant="setup"
      eyebrow="One-Time Onboarding"
      headline="Building Brighter"
      headlineAccent="Futures."
      intro="This one-time onboarding screen is available only before the first Super Admin account exists. Once created, public setup locks automatically."
      highlightsLabel="Provisioning Lifecycle"
      highlights={ONBOARDING_STEPS}
      footerText={footerText}
    >
      <div className="overflow-hidden rounded-2xl border border-[#e3d9c6] bg-white shadow-[0_18px_48px_rgba(4,21,61,0.08)]">
        <div
          aria-hidden="true"
          className="h-1 w-full bg-gradient-to-r from-[#04153d] via-[#1d4ed8] to-[#d9a35b]"
        />

        <div className="space-y-6 p-6 sm:p-9 lg:p-10">
          <header className="space-y-3 border-b border-[#efe7d8] pb-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d9a35b] bg-[#d9a35b]/12 px-3 py-1 text-[11px] font-semibold text-[#0b1a44]">
                <ShieldCheck className="size-3.5 text-[#b07d35]" aria-hidden="true" />
                <span>Fixed Role</span>
                <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wide text-[#04153d]">
                  SUPER_GROUP_ADMIN
                </span>
              </span>

              {devMode ? (
                <span className="text-[11px] font-medium text-[#475569]">
                  Development mode
                </span>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <h1 className="font-[Georgia,'Times_New_Roman',Times,serif] text-2xl font-bold leading-tight tracking-tight text-[#0b1a44] sm:text-[1.85rem]">
                Establish Your School&apos;s Digital Foundation.
              </h1>
              <p className="text-sm leading-relaxed text-[#475569]">
                Register the first Super Admin account for Shri M. Raizada Global School to oversee branches, users, and role-based access securely.
              </p>
            </div>
          </header>

          {!devMode ? (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-lg border border-amber-800/25 bg-amber-50 px-3.5 py-3 text-sm text-amber-950"
            >
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0 text-amber-700"
                aria-hidden="true"
              />
              <div className="space-y-0.5">
                <p className="font-semibold">Production bootstrap disabled</p>
                <p className="text-xs leading-relaxed text-amber-900/80">
                  Initial administrator setup is disabled outside development mode until the secure Spring Boot bootstrap API is connected.
                </p>
              </div>
            </div>
          ) : null}

          <InitialSetupForm setupDisabled={!devMode} />
        </div>
      </div>
    </AuthSplitShell>
  );
}

function InitialSetupSkeleton() {
  return (
    <AuthSplitShell
      variant="setup"
      eyebrow="One-Time Onboarding"
      headline="Building Brighter"
      headlineAccent="Futures."
      intro="This one-time onboarding screen is available only before the first Super Admin account exists."
      highlightsLabel="Provisioning Lifecycle"
      highlights={ONBOARDING_STEPS}
      footerText="Checking setup status..."
    >
      <div className="overflow-hidden rounded-2xl border border-[#e3d9c6] bg-white p-6 shadow-[0_18px_48px_rgba(4,21,61,0.08)] sm:p-9 lg:p-10">
        <div className="space-y-5" aria-busy="true">
          <span className="sr-only">Loading initial setup...</span>
          <div className="space-y-2 border-b border-[#efe7d8] pb-5">
            <Skeleton className="h-6 w-52 rounded-full" />
            <Skeleton className="h-8 w-80 max-w-full rounded-md" />
            <Skeleton className="h-4 w-full rounded-md" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-11 w-full rounded-lg sm:col-span-2" />
            <Skeleton className="h-11 w-full rounded-lg" />
            <Skeleton className="h-11 w-full rounded-lg" />
            <Skeleton className="h-11 w-full rounded-lg sm:col-span-2" />
            <Skeleton className="h-11 w-full rounded-lg" />
            <Skeleton className="h-11 w-full rounded-lg" />
          </div>
          <Skeleton className="h-24 w-full rounded-lg" />
          <Skeleton className="h-11 w-full rounded-lg" />
        </div>
      </div>
    </AuthSplitShell>
  );
}

export default function InitialSetupPage() {
  return (
    <Suspense fallback={<InitialSetupSkeleton />}>
      <InitialSetupContent />
    </Suspense>
  );
}
