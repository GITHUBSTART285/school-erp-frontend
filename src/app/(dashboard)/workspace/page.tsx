import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { Badge } from "@/components/atoms/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/atoms/card";
import { Skeleton } from "@/components/atoms/skeleton";
import { ROLES } from "@/constants/rbac";
import { getCurrentUser } from "@/lib/auth-session";

export const metadata: Metadata = {
  title: "Workspace",
};

async function WorkspaceContent() {
  await connection();
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <div className="space-y-component">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          Welcome, {user.name}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your role workspace is ready for future module integration.
        </p>
      </div>

      <Card className="max-w-xl py-0">
        <CardHeader className="p-5 sm:p-6">
          <CardTitle className="text-base font-semibold">
            Assigned Roles
          </CardTitle>
          <CardDescription>
            Module dashboards for your role have not been implemented yet.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2 px-5 pb-6 sm:px-6">
          {user.roles.map((roleId) => (
            <Badge key={roleId} variant="secondary" className="font-medium">
              {ROLES[roleId]?.label ?? roleId}
            </Badge>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function WorkspaceSkeleton() {
  return (
    <Card className="max-w-xl p-6" aria-busy="true">
      <span className="sr-only">Loading workspace...</span>
      <Skeleton className="h-6 w-48" />
      <Skeleton className="mt-3 h-4 w-72" />
    </Card>
  );
}

export default function WorkspacePage() {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <WorkspaceContent />
    </Suspense>
  );
}
