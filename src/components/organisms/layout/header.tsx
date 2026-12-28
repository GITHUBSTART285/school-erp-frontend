"use client";

import { useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "@teispace/next-themes";
import { Bell, Sun, Moon, User } from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/atoms/avatar";
import { SidebarTrigger } from "@/components/organisms/layout/sidebar";
import { GlobalSearch } from "@/components/organisms/search/global-search";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/molecules/dropdown-menu";
import { logoutAction } from "@/app/(auth)/actions";
import { ROLES } from "@/constants/rbac";
import { useCurrentUser } from "@/hooks/use-permission";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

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
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const user = useCurrentUser();

  async function handleLogout() {
    await logoutAction();
    router.replace("/login");
    router.refresh();
  }
  const timestamp = useSyncExternalStore(
    subscribeClock,
    getClockSnapshot,
    getClockServerSnapshot,
  );
  const now = timestamp !== null ? new Date(timestamp * 1000) : null;

  const isDark = now !== null && theme === "dark";
  const displayName = user?.name.trim() || "Not signed in";
  const primaryRoleId = user?.roles[0];
  const primaryRoleLabel = primaryRoleId ? ROLES[primaryRoleId]?.label : undefined;

  return (
    <header className="flex h-16 shrink-0 items-center gap-control-gap border-b bg-card px-page-x">
      <SidebarTrigger className="-ml-1" />

      <GlobalSearch className="hidden md:block" />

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
              <AvatarFallback
                className={
                  user
                    ? "bg-navy-800 text-white"
                    : "bg-muted text-muted-foreground"
                }
              >
                {user ? (
                  getInitials(user.name)
                ) : (
                  <User className="size-4" aria-hidden="true" />
                )}
              </AvatarFallback>
            </Avatar>
            <span className="hidden text-left leading-tight md:inline">
              <span className="block text-sm font-semibold">{displayName}</span>
              {primaryRoleLabel ? (
                <span className="block text-[11px] font-normal text-muted-foreground">
                  {primaryRoleLabel}
                </span>
              ) : null}
            </span>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="space-y-0.5">
                <span className="block">{displayName}</span>
                {primaryRoleLabel ? (
                  <span className="block text-xs font-normal text-muted-foreground">
                    {primaryRoleLabel}
                  </span>
                ) : null}
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem>Profile</DropdownMenuItem>
            <DropdownMenuItem>Change password</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => {
                void handleLogout();
              }}
            >
              Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}