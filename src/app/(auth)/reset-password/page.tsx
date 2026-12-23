
import type { Metadata } from "next";
import { AuthTemplate } from "@/components/templates/auth-template";

export const metadata: Metadata = {
  title: "Reset Password",
};

export default function ResetPasswordPage() {
  return (
    <AuthTemplate>
      <div className="space-y-1 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          Reset Password
        </h1>
        <p className="text-sm text-muted-foreground">
          Create a new password for your account.
        </p>
      </div>
    </AuthTemplate>
  );
}
