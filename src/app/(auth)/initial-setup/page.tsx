import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { buttonVariants } from "@/components/atoms/button";
import { InitialSetupForm } from "@/components/organisms/auth/initial-setup-form";
import { cn } from "@/lib/utils";
import {
  hasDevSuperAdmin,
  isDevAuthEnabled,
} from "@/services/dev/dev-auth.store";

export const metadata: Metadata = {
  title: "Initial Setup",
  robots: { index: false, follow: false },
};

export default function InitialSetupPage() {
  const devMode = isDevAuthEnabled();
  const alreadyBootstrapped = devMode && hasDevSuperAdmin();

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <div className="w-full max-w-md space-y-6 rounded-xl border bg-background p-6 shadow-sm">
        <div className="flex flex-col items-center space-y-2 text-center">
          <div className="flex size-11 items-center justify-center rounded-xl bg-primary font-display text-xl font-semibold text-primary-foreground">
            G
          </div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            SM Raizada Global School ERP
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">
            Create Your Super Admin Account
          </h1>
          <p className="text-sm text-muted-foreground">
            This account will manage the entire organization, authorized branches, users, and role assignments.
          </p>
          {devMode ? (
            <Badge variant="outline" className="text-[11px] font-medium">
              Development-only in-memory bootstrap
            </Badge>
          ) : null}
        </div>

        {alreadyBootstrapped ? (
          <div className="space-y-4 rounded-lg border bg-muted/20 p-4 text-center">
            <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-success/10 text-success">
              <CheckCircle2 className="size-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                Initial setup is already complete
              </p>
              <p className="text-xs text-muted-foreground">
                A Super Admin account has already been created in this development session.
              </p>
            </div>
            <Link href="/login" className={cn(buttonVariants(), "w-full")}>
              Go to Sign in
            </Link>
          </div>
        ) : (
          <InitialSetupForm />
        )}
      </div>
    </main>
  );
}
