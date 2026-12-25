"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "@teispace/next-themes";
import { Bell, Search, Sun, Moon } from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/atoms/avatar";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const control =
  "h-9 rounded-lg border bg-card px-3 text-sm font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";

const iconButton =
  "relative flex size-9 items-center justify-center rounded-lg border bg-card text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";

const subscribeClock = (onStoreChange: () => void) => {
  const timer = setInterval(onStoreChange, 1000);
  return () => clearInterval(timer);
};
const getClockSnapshot = () => Math.floor(Date.now() / 1000);
const getClockServerSnapshot = () => null;

export function Header() {
  const { theme, setTheme } = useTheme();
  const timestamp = useSyncExternalStore(
    subscribeClock,
    getClockSnapshot,
    getClockServerSnapshot,
  );
  const now = timestamp !== null ? new Date(timestamp * 1000) : null;

  const isDark = now !== null && theme === "dark";

  return (
    <header className="flex h-16 shrink-0 items-center gap-control-gap border-b bg-card px-page-x">
      <SidebarTrigger className="-ml-1" />

      <label className="relative hidden min-w-0 max-w-xl flex-1 md:block">
        <span className="sr-only">Search</span>
        <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
        <input
          type="search"
          placeholder="Search anywhere: menus, students, admission no, mobile..."
          className="h-9 w-full rounded-lg border bg-card pl-9 pr-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>

      <div className="ml-auto flex items-center gap-element">
        <select aria-label="Branch" defaultValue="all" className={`hidden lg:block ${control}`}>
          <option value="all">All Branches</option>
          <option value="main">Main Branch (Demo)</option>
        </select>

        <select aria-label="Academic year" defaultValue="2026-27" className={control}>
          <option value="2026-27">Session 2026-27</option>
          <option value="2025-26">Session 2025-26</option>
        </select>

        {now && (
          <div className="hidden text-right text-xs leading-tight xl:block">
            <p className="font-semibold">
              {now.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric" })}
            </p>
            <p className="text-muted-foreground">{now.toLocaleTimeString("en-IN")}</p>
          </div>
        )}

        <button type="button" aria-label="Notifications, 3 unread" className={iconButton}>
          <Bell className="size-4" />
          <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">
            3
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTheme(isDark ? "light" : "dark")}
          disabled={!now}
          aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          className={iconButton}
        >
          {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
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