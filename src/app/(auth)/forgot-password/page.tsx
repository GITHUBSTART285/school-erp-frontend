import type { Metadata } from "next";

import { ForgotPasswordForm } from "@/components/organisms/auth/forgot-password-form";
import { AuthTemplate } from "@/components/templates/auth-template";

export const metadata: Metadata = {
  title: "Forgot Password",
};

export default function ForgotPasswordPage() {
  return (
    <AuthTemplate>
      <div className="space-y-1 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          Forgot Password
        </h1>
        <p className="text-sm text-muted-foreground">
          Enter your email to reset your password.
        </p>
      </div>

      <ForgotPasswordForm />
    </AuthTemplate>
  );
}
