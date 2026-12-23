import type { Metadata } from "next";
import { Button } from "@/components/atoms/button";
import { Input } from "@/components/atoms/input";
import { AuthTemplate } from "@/components/templates/auth-template";
export const metadata: Metadata = {
  title: "Login",
};

export default function LoginPage() {
  return (
  <AuthTemplate>
    <div className="space-y-1 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">
        School ERP
      </h1>
      <p className="text-sm text-muted-foreground">
        Sign in to the Admin Panel
      </p>
    </div>

    <form className="space-y-4">
      <div className="space-y-2">
        <label htmlFor="email" className="text-sm font-medium">
          Email
        </label>
        <Input
          id="email"
          type="email"
          placeholder="admin@school.com"
          autoComplete="email"
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="password" className="text-sm font-medium">
          Password
        </label>
        <Input
          id="password"
          type="password"
          placeholder="••••••••"
          autoComplete="current-password"
        />
      </div>

      <Button type="submit" className="w-full">
        Sign in
      </Button>
     </form>
  </AuthTemplate>
  );
}