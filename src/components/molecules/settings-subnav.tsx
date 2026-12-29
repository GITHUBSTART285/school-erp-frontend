"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  KeyRound,
  Landmark,
  MapPin,
  Settings,
  ShieldCheck,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";

import { useCurrentUser } from "@/hooks/use-permission";
import { canRegisterUsers, hasRole } from "@/lib/rbac";
import { cn } from "@/lib/utils";

type SettingsNavLink = {
  label: string;
  href: string;
  icon: LucideIcon;
  exact?: boolean;
  requiresOrgId?: boolean;
  requiresUserAdmin?: boolean;
};

const SETTINGS_NAV_LINKS: readonly SettingsNavLink[] = [
  { label: "Overview", href: "/settings", icon: Settings, exact: true },
  {
    label: "Users",
    href: "/settings/users",
    icon: Users,
    exact: true,
    requiresUserAdmin: true,
  },
  {
    label: "Register User",
    href: "/settings/users/register",
    icon: UserPlus,
    exact: true,
    requiresUserAdmin: true,
  },
  {
    label: "Branches",
    href: "/settings/branches",
    icon: Building2,
    exact: true,
    requiresOrgId: true,
  },
  {
    label: "Regions & Cities",
    href: "/settings/regions",
    icon: MapPin,
    exact: true,
    requiresOrgId: true,
  },
  {
    label: "Organization",
    href: "/settings/organization",
    icon: Landmark,
    exact: true,
    requiresOrgId: true,
  },
  {
    label: "Sessions",
    href: "/settings/sessions",
    icon: KeyRound,
    exact: true,
    requiresOrgId: true,
  },
  {
    label: "School Config",
    href: "/settings/school-config",
    icon: ShieldCheck,
    exact: true,
    requiresOrgId: true,
  },
];

export function SettingsSubnav() {
  const pathname = usePathname();
  const user = useCurrentUser();
  const isSuperAdmin = hasRole(user, "SUPER_GROUP_ADMIN");
  const canManageUsers = canRegisterUsers(user);
  const hasOrgId = Boolean(user?.organizationId?.trim());

  const items = SETTINGS_NAV_LINKS.filter((item) => {
    if (item.requiresUserAdmin && !canManageUsers) return false;
    if (item.requiresOrgId && (!isSuperAdmin || !hasOrgId)) return false;
    return isSuperAdmin || canManageUsers;
  });

  if (items.length === 0) return null;

  return (
    <nav
      aria-label="Settings navigation"
      className="flex flex-wrap items-center gap-1.5 border-b pb-3"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active
                ? "border-primary/20 bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            )}
          >
            <Icon className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
