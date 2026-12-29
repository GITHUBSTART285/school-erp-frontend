import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { getPostLoginRoute } from "@/lib/auth-redirect";
import { getCurrentUser } from "@/lib/auth-session";
import {
  hasDevSuperAdmin,
  isDevAuthEnabled,
} from "@/services/dev/dev-auth.store";

async function HomeRedirect() {
  await connection();
  const user = await getCurrentUser();
  if (!user && isDevAuthEnabled() && !hasDevSuperAdmin()) {
    redirect("/initial-setup");
  }
  redirect(getPostLoginRoute(user));
  return null;
}

export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <HomeRedirect />
    </Suspense>
  );
}
