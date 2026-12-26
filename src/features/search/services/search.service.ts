import { navItems, type NavItem } from "@/constants/nav";
import type { SearchResultItem } from "@/features/search/types/search.types";

/**
 * Implemented dashboard routes confirmed to have a page.tsx.
 * Excludes the 7 unimplemented nav routes (404) and /parents.
 */
const IMPLEMENTED_MENU_ROUTES = new Set<string>([
  "/dashboard",
  "/students",
  "/teachers",
  "/academics",
  "/attendance",
  "/fees",
  "/examinations",
  "/timetable",
  "/homework",
  "/library",
  "/transport",
  "/hr",
  "/reports",
  "/settings",
]);

function getSearchableMenus(): NavItem[] {
  return navItems.filter((item) => IMPLEMENTED_MENU_ROUTES.has(item.href));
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
 * Performs case-insensitive client-side filtering over implemented menu items.
 * When query is empty, returns all implemented menus so focused users can jump quickly.
 *
 * Future Spring Boot entity search (students, teachers, etc.) can be composed
 * alongside this function without changing the SearchResultItem contract.
 */
export function searchMenus(query: string): SearchResultItem[] {
  const normalized = query.trim().toLowerCase();
  const menus = getSearchableMenus();

  const matches = normalized
    ? menus.filter(
        (item) =>
          item.title.toLowerCase().includes(normalized) ||
          item.href.toLowerCase().includes(normalized),
      )
    : menus;

  return matches.map(toMenuResult);
}
