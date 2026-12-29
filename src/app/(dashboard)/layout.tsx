import { Suspense } from "react";
import { connection } from "next/server";
import { Skeleton } from "@/components/atoms/skeleton";
import { DashboardTemplate } from "@/components/templates/dashboard-template";
import { getCurrentUser } from "@/lib/auth-session";
import { RbacProvider } from "@/providers/rbac-provider";

async function AuthenticatedDashboard({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  const user = await getCurrentUser();

  return (
    <RbacProvider user={user}>
      <DashboardTemplate>{children}</DashboardTemplate>
    </RbacProvider>
  );
}

/**
 * Shell-only fallback rendered while `getCurrentUser()` resolves.
 * Intentionally does NOT mount `{children}` or an unauthenticated `RbacProvider`.
 */
function DashboardLayoutFallback() {
  return (
    <div className="flex min-h-svh w-full bg-background" aria-busy="true">
      <div
        className="hidden w-64 shrink-0 border-r border-sidebar-border bg-sidebar md:block"
        aria-hidden="true"
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <div
          className="flex h-16 shrink-0 items-center border-b bg-card px-page-x"
          aria-hidden="true"
        >
          <Skeleton className="h-9 w-64 rounded-lg" />
        </div>
        <main className="flex flex-1 flex-col gap-component px-page-x py-page-y">
          <span className="sr-only">Loading dashboard...</span>
          <Skeleton className="h-8 w-52" />
          <Skeleton className="h-44 w-full rounded-xl" />
        </main>
      </div>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<DashboardLayoutFallback />}>
      <AuthenticatedDashboard>{children}</AuthenticatedDashboard>
    </Suspense>
  );
}
