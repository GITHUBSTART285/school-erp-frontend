
"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { Bell, Search, Sun, Moon } from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/atoms/avatar";
import { Separator } from "@/components/atoms/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { navItems } from "@/constants/nav";

export function Header() {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const href =
    "/" + (pathname.split("/").filter(Boolean)[0] ?? "dashboard");

  const title =
    navItems.find((item) => item.href === href)?.title ?? "Dashboard";

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b bg-background px-4 md:px-7">
      <SidebarTrigger className="-ml-1" />

      <Separator orientation="vertical" className="h-4" />

      <nav
        aria-label="Breadcrumb"
        className="text-sm text-muted-foreground"
      >
        <strong className="text-foreground">{title}</strong> / Overview
      </nav>

      <div className="ml-auto flex items-center gap-3">
        {/* Search */}
        <label className="relative hidden lg:block">
          <span className="sr-only">Search</span>

          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />

          <input
            type="search"
            placeholder="Search students, teachers, modules... Ctrl K"
            className="h-10 w-80 rounded-full border bg-background pl-9 pr-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          disabled={!mounted}
          aria-label={
            mounted
              ? `Switch to ${theme === "dark" ? "light" : "dark"} mode`
              : "Toggle theme"
          }
          className="flex size-10 items-center justify-center rounded-full border bg-background text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          {mounted && theme === "dark" ? (
            <Sun className="size-4" />
          ) : (
            <Moon className="size-4" />
          )}
        </button>

        {/* Academic Year */}
        <select
          aria-label="Academic year"
          defaultValue="2026-27"
          className="h-9 rounded-full border bg-background px-3 text-sm font-semibold text-foreground outline-none"
        >
          <option value="2026-27">2026 – 2027</option>
          <option value="2025-26">2025 – 2026</option>
        </select>

        {/* Notifications */}
        <button
          type="button"
          aria-label="Notifications, 3 unread"
          className="relative flex size-10 items-center justify-center rounded-full border bg-background text-foreground hover:bg-accent"
        >
          <Bell className="size-4" />

          <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">
            3
          </span>
        </button>

        {/* Profile */}
        <DropdownMenu>
          <DropdownMenuTrigger
            className="flex items-center gap-2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Profile menu"
          >
            <Avatar className="size-9">
              <AvatarFallback className="bg-navy-800 text-white">
                SA
              </AvatarFallback>
            </Avatar>

            <span className="hidden text-sm font-semibold md:inline">
              Super Admin
            </span>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel>Super Admin</DropdownMenuLabel>

            <DropdownMenuSeparator />

            <DropdownMenuItem>Profile</DropdownMenuItem>
            <DropdownMenuItem>Change password</DropdownMenuItem>

            <DropdownMenuSeparator />

            <DropdownMenuItem>Logout</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
