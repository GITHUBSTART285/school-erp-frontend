import { Suspense } from "react";
import type { Metadata } from "next";

import { LoginForm } from "@/components/organisms/auth/login-form";
import {
  AuthSplitShell,
  type EditorialHighlight,
} from "@/components/templates/auth-split-shell";

export const metadata: Metadata = {
  title: "Login",
};

const LOGIN_HIGHLIGHTS: readonly EditorialHighlight[] = [
  {
    index: "01",
    title: "Academic Excellence",
    description:
      "Structured curriculum, assessments, and progress oversight for every class.",
  },
  {
    index: "02",
    title: "Unified Campus ERP",
    description:
      "Admissions, students, attendance, and administration connected seamlessly.",
  },
  {
    index: "03",
    title: "Role-Based Governance",
    description:
      "Dedicated permissions protecting institutional records across every role.",
  },
  {
    index: "04",
    title: "Real-Time Clarity",
    description:
      "Timely operational insights accessible across desktop, tablet, and mobile.",
  },
];

type SearchParams = Promise<{ setup?: string; reason?: string }>;

async function LoginNotice({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;

  if (sp.setup === "complete") {
    return (
      <p
        role="status"
        className="rounded-lg border border-emerald-800/20 bg-emerald-50 px-3.5 py-2.5 text-center text-xs font-medium text-emerald-900"
      >
        Super Admin account created. Sign in with your Login ID and password.
      </p>
    );
  }

  if (sp.reason === "session-expired") {
    return (
      <p
        role="alert"
        className="rounded-lg border border-amber-800/25 bg-amber-50 px-3.5 py-2.5 text-center text-xs font-medium text-amber-950"
      >
        Your session has expired. Please sign in again.
      </p>
    );
  }

  if (sp.reason === "logout") {
    return (
      <p
        role="status"
        className="rounded-lg border border-[#e3d9c6] bg-[#f8f4ea] px-3.5 py-2.5 text-center text-xs font-medium text-[#475569]"
      >
        You have been signed out safely.
      </p>
    );
  }

  return null;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <AuthSplitShell
      variant="login"
      eyebrow="Institutional Portal"
      headline="Building Brighter"
      headlineAccent="Futures."
      intro="A unified digital campus built for disciplined administration, transparent governance, and lasting academic excellence at Shri M. Raizada Global School."
      highlightsLabel="Pillars of the Platform"
      highlights={LOGIN_HIGHLIGHTS}
      footerText="Shri M. Raizada Global School · Authorized Access Only"
    >
      <div className="overflow-hidden rounded-2xl border border-[#e3d9c6] bg-white shadow-[0_18px_48px_rgba(4,21,61,0.08)]">
        {/* Restrained navy & gold editorial header rule */}
        <div
          aria-hidden="true"
          className="h-1 w-full bg-gradient-to-r from-[#04153d] via-[#04153d] to-[#d9a35b]"
        />

        <div className="space-y-6 p-7 sm:p-9">
          <header className="space-y-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#b07d35]">
              Portal Sign In
            </p>
            <h1 className="font-[Georgia,'Times_New_Roman',Times,serif] text-3xl font-bold leading-tight tracking-tight text-[#0b1a44]">
              Welcome Back
            </h1>
            <p className="text-sm leading-relaxed text-[#475569]">
              Enter your assigned credentials to access your school workspace.
            </p>
          </header>

          <Suspense fallback={null}>
            <LoginNotice searchParams={searchParams} />
          </Suspense>

          <LoginForm />

          <p className="border-t border-[#efe7d8] pt-5 text-center text-[11px] leading-relaxed text-[#475569]">
            Accounts are provisioned exclusively by the School Administrator.
          </p>
        </div>
      </div>
    </AuthSplitShell>
  );
}
