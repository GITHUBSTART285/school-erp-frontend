import type { Metadata } from "next";
import { AuthTemplate } from "@/components/templates/auth-template";
import { LoginForm } from "@/features/auth/components/login-form";

export const metadata: Metadata = {
  title: "Login",
};

export default function LoginPage() {
  return (
    <AuthTemplate>
      <div className="space-y-1 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          SM Raizada Global School
        </h1>
        <p className="text-sm text-muted-foreground">
          Sign in to the Admin Panel
        </p>
      </div>

      <LoginForm />
    </AuthTemplate>
  );
}