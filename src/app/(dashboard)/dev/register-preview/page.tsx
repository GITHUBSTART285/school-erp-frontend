import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/atoms/breadcrumb";
import { RegisterUserForm } from "@/components/organisms/users/register-user-form";

export const metadata: Metadata = {
  title: "Register User Preview (Dev Only)",
  robots: { index: false, follow: false },
};

export default function RegisterUserPreviewPage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  return (
    <div className="space-y-component">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link href="/dashboard" />}>
              Dashboard
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link href="/settings" />}>
              Settings
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>Register User Preview</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          Register User
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Development-only visual preview. No user session is mocked and submission is disabled.
        </p>
      </div>

      <RegisterUserForm previewMode registerableBranches={[]} />
    </div>
  );
}
