import { Suspense } from "react";
import { DashboardTemplate } from "@/components/templates/dashboard-template";
import { getCurrentUser } from "@/lib/auth-session";
import { RbacProvider } from "@/providers/rbac-provider";

async function AuthenticatedDashboard({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  return (
    <RbacProvider user={user}>
      <DashboardTemplate>{children}</DashboardTemplate>
    </RbacProvider>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <RbacProvider user={null}>
          <DashboardTemplate>{children}</DashboardTemplate>
        </RbacProvider>
      }
    >
      <AuthenticatedDashboard>{children}</AuthenticatedDashboard>
    </Suspense>
  );
}
