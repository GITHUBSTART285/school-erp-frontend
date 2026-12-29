import {
  Building2,
  FileSpreadsheet,
  KeyRound,
  Landmark,
  LayoutGrid,
  MapPin,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";

import { navItems, type NavItem } from "@/constants/nav";
import { canAccessRoute, hasRole } from "@/lib/rbac";
import type { AuthUser } from "@/types/rbac/rbac.types";
import type { SearchResultItem } from "@/types/search/search.types";

/**
 * Implemented sub-routes not listed directly in the primary sidebar.
 * Every route here corresponds to an existing page under src/app/(dashboard)/.
 */
const ADDITIONAL_SEARCHABLE_ROUTES: readonly (NavItem & {
  requiresOrgId?: boolean;
})[] = [
  { title: "Workspace", href: "/workspace", icon: LayoutGrid },
  {
    title: "Student Registers",
    href: "/students/registers",
    icon: FileSpreadsheet,
  },
  { title: "User Management", href: "/settings/users", icon: Users },
  {
    title: "Register User",
    href: "/settings/users/register",
    icon: UserPlus,
  },
  {
    title: "Branch Management",
    href: "/settings/branches",
    icon: Building2,
    requiresOrgId: true,
  },
  {
    title: "Regions & Cities",
    href: "/settings/regions",
    icon: MapPin,
    requiresOrgId: true,
  },
  {
    title: "Organization Profile",
    href: "/settings/organization",
    icon: Landmark,
    requiresOrgId: true,
  },
  {
    title: "Active User Sessions",
    href: "/settings/sessions",
    icon: KeyRound,
    requiresOrgId: true,
  },
  {
    title: "School Config & Policies",
    href: "/settings/school-config",
    icon: ShieldCheck,
    requiresOrgId: true,
  },
];

const ALL_SEARCHABLE_ROUTES: readonly (NavItem & {
  requiresOrgId?: boolean;
})[] = [...navItems, ...ADDITIONAL_SEARCHABLE_ROUTES];

function getSearchableMenus(user: AuthUser | null): NavItem[] {
  if (!user) return [];
  const hasOrgId = Boolean(user.organizationId?.trim());
  return ALL_SEARCHABLE_ROUTES.filter((item) => {
    if (!canAccessRoute(user, item.href)) return false;
    if (
      item.requiresOrgId &&
      (!hasRole(user, "SUPER_GROUP_ADMIN") || !hasOrgId)
    ) {
      return false;
    }
    return true;
  });
}

function toMenuResult(item: NavItem): SearchResultItem {
  return {
    id: `menu:${item.href}`,
    group: "menu",
    title: item.title,
    subtitle: item.href,
    href: item.href,
    icon: item.icon,
  };
}

/**
 * Performs case-insensitive client-side filtering over implemented routes
 * authorized for the signed-in user. Fails closed when `user` is null or omitted.
 *
 * Future Spring Boot entity search (students, teachers, etc.) can be composed
 * alongside this function without changing the SearchResultItem contract.
 */
export function searchMenus(
  query: string,
  user: AuthUser | null = null,
): SearchResultItem[] {
  const normalized = query.trim().toLowerCase();
  const menus = getSearchableMenus(user);

  const matches = normalized
    ? menus.filter(
        (item) =>
          item.title.toLowerCase().includes(normalized) ||
          item.href.toLowerCase().includes(normalized),
      )
    : menus;

  return matches.map(toMenuResult);
}
