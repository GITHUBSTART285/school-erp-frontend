import { Suspense } from "react";
import type { Metadata } from "next";

import { Skeleton } from "@/components/atoms/skeleton";
import { ResetPasswordForm } from "@/components/organisms/auth/reset-password-form";
import { AuthTemplate } from "@/components/templates/auth-template";

export const metadata: Metadata = {
  title: "Reset Password",
};

type SearchParams = Promise<{ token?: string }>;

async function ResetPasswordContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : null;
  return <ResetPasswordForm token={token} />;
}

function ResetPasswordSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <span className="sr-only">Loading reset password form...</span>
      <Skeleton className="h-9 w-full rounded-lg" />
      <Skeleton className="h-9 w-full rounded-lg" />
      <Skeleton className="h-9 w-full rounded-lg" />
    </div>
  );
}

export default function ResetPasswordPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <AuthTemplate>
      <div className="space-y-1 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          Reset Password
        </h1>
        <p className="text-sm text-muted-foreground">
          Create a new password for your account.
        </p>
      </div>

      <Suspense fallback={<ResetPasswordSkeleton />}>
        <ResetPasswordContent searchParams={searchParams} />
      </Suspense>
    </AuthTemplate>
  );
}
