"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/organisms/layout/sidebar";
import { navItems } from "@/constants/nav";

const iconColors: Record<string, string> = {
  "/dashboard": "text-violet-300",
  "/students": "text-sky-400",
  "/teachers": "text-emerald-400",
  "/academics": "text-pink-400",
  "/attendance": "text-teal-300",
  "/fees": "text-green-400",
  "/examinations": "text-red-400",
  "/timetable": "text-amber-300",
  "/homework": "text-orange-400",
  "/library": "text-cyan-300",
  "/transport": "text-yellow-300",
  "/hr": "text-fuchsia-400",
  "/reports": "text-indigo-300",
  "/settings": "text-slate-300",
    "/admissions": "text-lime-300",
  "/expenses": "text-rose-400",
  "/certificates": "text-amber-400",
  "/inventory": "text-blue-300",
  "/gate-pass": "text-emerald-300",
  "/events": "text-purple-300",
  "/medical": "text-red-300",
};

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border pb-4">
        <Link
          href="/dashboard"
          className="flex flex-col items-center gap-2 pt-2 text-center group-data-[collapsible=icon]:pt-0"
        >
          <div className="flex size-11 items-center justify-center rounded-xl bg-primary font-display text-xl font-semibold text-primary-foreground">
            G
          </div>
          <span className="font-display text-base font-semibold leading-tight text-sidebar-foreground group-data-[collapsible=icon]:hidden">
            SM Raizada
            <br />
            Global School
          </span>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const active =
                  pathname === item.href || pathname.startsWith(item.href + "/");

                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      render={<Link href={item.href} />}
                      tooltip={item.title}
                      isActive={active}
                    >
                      <item.icon
                        className={active ? "text-white" : iconColors[item.href]}
                      />
                      <span>{item.title}</span>
                      {item.chevron && (
                        <ChevronRight className="ml-auto size-4 opacity-70" />
                      )}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="group-data-[collapsible=icon]:hidden">
        <div className="rounded-lg border border-sidebar-border bg-sidebar-surface p-3 text-xs text-sidebar-foreground">
          Academic year
          <div className="text-sm font-semibold text-sidebar-foreground">
            2026-27 · Term 2
          </div>
        </div>

        <p className="px-1 text-[11px] text-sidebar-foreground/70">
          School Management ERP · v1.0.0
        </p>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}