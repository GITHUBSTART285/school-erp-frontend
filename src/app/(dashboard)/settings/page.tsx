import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import {
  ArrowRight,
  Building2,
  KeyRound,
  Landmark,
  MapPin,
  ShieldCheck,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/atoms/breadcrumb";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/atoms/card";
import { Skeleton } from "@/components/atoms/skeleton";
import { SettingsSubnav } from "@/components/molecules/settings-subnav";
import { UnauthorizedState } from "@/components/molecules/unauthorized-state";
import { getPostLoginRoute } from "@/lib/auth-redirect";
import { getCurrentUser } from "@/lib/auth-session";
import { canAccessRoute, canRegisterUsers, hasRole } from "@/lib/rbac";

export const metadata: Metadata = {
  title: "Settings",
};

type SettingsCardItem = {
  title: string;
  description: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
  available: boolean;
  unavailableNote?: string;
};

async function SettingsContent() {
  await connection();
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (!canAccessRoute(user, "/settings")) {
    return (
      <div className="space-y-component py-4">
        <UnauthorizedState
          title="Settings access restricted"
          description="Only Super / Group Admin accounts can access Settings until module permissions are confirmed."
          backHref={getPostLoginRoute(user)}
          backLabel="Go to your workspace"
        />
      </div>
    );
  }

  const canManageUsers = canRegisterUsers(user);
  const isSuperAdmin = hasRole(user, "SUPER_GROUP_ADMIN");
  const hasOrgId = Boolean(user.organizationId?.trim());

  const cards: SettingsCardItem[] = [
    ...(canManageUsers
      ? [
          {
            title: "User Management",
            description:
              "Review registered accounts, edit profiles, reset passwords, manage roles, and control access status.",
            href: "/settings/users",
            icon: Users,
            available: true,
          },
          {
            title: "Register User",
            description:
              "Create a new ERP account with a single assigned role and authorized branch scope.",
            href: "/settings/users/register",
            icon: UserPlus,
            available: true,
          },
        ]
      : []),
    ...(isSuperAdmin
      ? [
          {
            title: "Branch Management",
            description:
              "View, create, and update school branches across cities and regions within your organization.",
            href: "/settings/branches",
            icon: Building2,
            available: hasOrgId,
            unavailableNote: "Organization identity missing",
          },
          {
            title: "Regions & Cities",
            description:
              "Manage regional groupings and cities used by branches belonging to your organization.",
            href: "/settings/regions",
            icon: MapPin,
            available: hasOrgId,
            unavailableNote: "Organization identity missing",
          },
          {
            title: "Organization Profile",
            description:
              "View and update your school organization's name, head office address, and official contact details.",
            href: "/settings/organization",
            icon: Landmark,
            available: hasOrgId,
            unavailableNote: "Organization identity missing",
          },
          {
            title: "Active User Sessions",
            description:
              "Monitor active login sessions within your organization and revoke compromised access.",
            href: "/settings/sessions",
            icon: KeyRound,
            available: hasOrgId,
            unavailableNote: "Organization identity missing",
          },
          {
            title: "School Config & Policies",
            description:
              "Manage central defaults, academic years, locked central policies, and permitted branch overrides.",
            href: "/settings/school-config",
            icon: ShieldCheck,
            available: hasOrgId,
            unavailableNote: "Organization identity missing",
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-component">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link href="/dashboard" />}>
              Dashboard
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>Settings</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          Settings
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage users, branches, and organization profile settings for your school.
        </p>
      </div>

      <SettingsSubnav />

      <div className="grid gap-4 sm:grid-cols-2">
        {cards.map((item) => {
          const Icon = item.icon;
          const cardBody = (
            <Card className="h-full gap-0 py-0 transition-colors group-hover:border-primary/40 group-hover:bg-accent/20">
              <CardHeader className="flex flex-row items-start gap-3.5 p-5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border bg-muted/40 text-foreground">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-base font-semibold">
                      {item.title}
                    </CardTitle>
                    {item.available ? (
                      <ArrowRight
                        className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                        aria-hidden="true"
                      />
                    ) : (
                      <Badge variant="outline" className="text-[11px] font-medium">
                        {item.unavailableNote ?? "Unavailable"}
                      </Badge>
                    )}
                  </div>
                  <CardDescription className="text-xs leading-relaxed">
                    {item.description}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="px-5 pb-4 pt-0">
                <span className="font-mono text-[11px] text-muted-foreground">
                  {item.href}
                </span>
              </CardContent>
            </Card>
          );

          if (!item.available) {
            return (
              <div key={item.href} className="opacity-70" aria-disabled="true">
                {cardBody}
              </div>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              className="group block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {cardBody}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function SettingsSkeleton() {
  return (
    <div className="space-y-component" aria-busy="true">
      <span className="sr-only">Loading settings...</span>
      <Skeleton className="h-5 w-32" />
      <div className="space-y-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <Card key={index} className="gap-0 p-5">
            <div className="flex items-start gap-3.5">
              <Skeleton className="size-10 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-3 w-32" />
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <SettingsContent />
    </Suspense>
  );
}
