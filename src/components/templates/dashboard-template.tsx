
import type { ReactNode } from "react";
import { AppSidebar } from "@/components/organisms/layout/app-sidebar";
import { Header } from "@/components/organisms/layout/header";
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar";

type DashboardTemplateProps = {
  children: ReactNode;
};

export function DashboardTemplate({
  children,
}: DashboardTemplateProps) {
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <Header />
        <main className="flex flex-1 flex-col gap-component px-page-x py-page-y md:p-6">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
