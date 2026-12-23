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
} from "@/components/ui/sidebar";
import { navItems } from "@/constants/nav";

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
            SM  Raizada 
            <br />
            Global School
          </span>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
  render={<Link href={item.href} />}
  tooltip={item.title}
  isActive={pathname === item.href || pathname.startsWith(item.href + "/")}
>
  <item.icon />
  <span>{item.title}</span>
  {item.chevron && <ChevronRight className="ml-auto size-4 opacity-70" />}
</SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="group-data-[collapsible=icon]:hidden">
     <div className="rounded-lg border border-sidebar-border bg-sidebar-accent p-3 text-xs text-sidebar-accent-foreground">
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