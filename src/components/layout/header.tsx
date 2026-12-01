"use client";

import { usePathname } from "next/navigation";
import { Bell, Search } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { navItems } from "@/constants/nav";

export function Header() {
  const pathname = usePathname();
  const href = "/" + (pathname.split("/").filter(Boolean)[0] ?? "dashboard");
  const title = navItems.find((i) => i.href === href)?.title ?? "Dashboard";

  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b bg-white px-4 md:px-7">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="h-4" />

      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <strong className="text-ink">{title}</strong> / Overview
      </nav>

      <div className="ml-auto flex items-center gap-3">
        <label className="relative hidden lg:block">
          <span className="sr-only">Search</span>
          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <input
            type="search"
            placeholder="Search students, teachers, modules...  Ctrl K"
            className="h-10 w-80 rounded-full border bg-paper pl-9 pr-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>

        <select
          aria-label="Academic year"
          defaultValue="2026-27"
          className="h-9 rounded-full bg-blue-50 px-3 text-sm font-semibold outline-none"
        >
          <option value="2026-27">2026 – 2027</option>
          <option value="2025-26">2025 – 2026</option>
        </select>

        <button
          aria-label="Notifications, 3 unread"
          className="relative flex size-10 items-center justify-center rounded-full border bg-white hover:bg-paper"
        >
          <Bell className="size-4" />
          <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">
            3
          </span>
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger
  className="flex items-center gap-2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
  aria-label="Profile menu"
>
  <Avatar className="size-9">
    <AvatarFallback className="bg-navy-800 text-white">SA</AvatarFallback>
  </Avatar>
  <span className="hidden text-sm font-semibold md:inline">Super Admin</span>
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