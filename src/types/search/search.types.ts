import type { LucideIcon } from "lucide-react";

/**
 * Supported global search result categories.
 * Currently only "menu" is active; backend entity types
 * can be added here when Spring Boot search APIs are integrated.
 */
export type SearchResultGroup = "menu";

export type SearchResultItem = {
  id: string;
  group: SearchResultGroup;
  title: string;
  subtitle?: string;
  href: string;
  icon?: LucideIcon;
};

/**
 * Extensible response envelope for future combined
 * client + backend search integration.
 */
export type GlobalSearchResponse = {
  query: string;
  items: SearchResultItem[];
};
