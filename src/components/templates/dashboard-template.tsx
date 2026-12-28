
import { Suspense, type ReactNode } from "react";
import { AppSidebar } from "@/components/organisms/layout/app-sidebar";
import { Header } from "@/components/organisms/layout/header";
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/organisms/layout/sidebar";

type DashboardTemplateProps = {
  children: ReactNode;
};

export function DashboardTemplate({
  children,
}: DashboardTemplateProps) {
  return (
    <SidebarProvider>
      <Suspense
        fallback={
          <div
            className="hidden w-(--sidebar-width) shrink-0 bg-sidebar md:block"
            aria-hidden="true"
          />
        }
      >
        <AppSidebar />
      </Suspense>
      <SidebarInset>
        <Header />
        <main className="flex flex-1 flex-col gap-component px-page-x py-page-y">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
