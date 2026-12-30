import type { ReactNode } from "react";
import { KeyRound, Lock, ShieldCheck } from "lucide-react";

type SetupTemplateProps = {
  isDevMode: boolean;
  children: ReactNode;
};

const HIGHLIGHTS = [
  {
    icon: ShieldCheck,
    title: "One-time bootstrap",
    description:
      "Initial setup locks automatically once the primary administrator account is created.",
  },
  {
    icon: KeyRound,
    title: "Centralized governance",
    description:
      "Manage authorized branches, user accounts, and role-based access from one workspace.",
  },
  {
    icon: Lock,
    title: "Protected onboarding",
    description:
      "Strong password rules and strict server-side validation protect administrator access.",
  },
] as const;

export function SetupTemplate({ isDevMode, children }: SetupTemplateProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4 sm:p-6 lg:p-8">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-2xl border border-border bg-card shadow-lg lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.18fr)]">
        {/* Left branding panel (navy-900 surface matching sidebar identity) */}
        <aside className="flex flex-col justify-between gap-6 bg-navy-900 p-6 text-sidebar-foreground sm:p-8 lg:p-10">
          <div className="space-y-7">
            <div className="flex items-center gap-3.5">
              <div
                aria-hidden="true"
                className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-sidebar-border bg-primary font-display text-2xl font-semibold text-primary-foreground shadow-sm"
              >
                G
              </div>
              <div className="min-w-0">
                <p className="font-display text-base font-semibold leading-tight text-white sm:text-lg">
                  Shri M. Raizada Global School
                </p>
                <p className="mt-0.5 text-xs font-medium text-sidebar-foreground/75">
                  School ERP · Administration Portal
                </p>
              </div>
            </div>

            <div className="hidden space-y-5 border-t border-sidebar-border pt-6 lg:block">
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/70">
                  Administrator Onboarding
                </p>
                <h2 className="font-display text-xl font-semibold leading-snug tracking-tight text-white">
                  Welcome to your School ERP workspace
                </h2>
                <p className="text-sm leading-relaxed text-sidebar-foreground/80">
                  Complete this one-time setup to provision your primary administrator account with secure, centralized governance across authorized school branches.
                </p>
              </div>

              <ul className="space-y-3.5 rounded-xl border border-sidebar-border bg-navy-800/60 p-4">
                {HIGHLIGHTS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.title} className="flex items-start gap-3">
                      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-sidebar-border bg-navy-700 text-sidebar-foreground">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <div className="space-y-0.5">
                        <p className="text-sm font-semibold text-white">
                          {item.title}
                        </p>
                        <p className="text-xs leading-relaxed text-sidebar-foreground/75">
                          {item.description}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          <div className="flex items-center gap-2 border-t border-sidebar-border pt-4 text-[11px] text-sidebar-foreground/70">
            <span
              aria-hidden="true"
              className={
                isDevMode
                  ? "size-2 shrink-0 rounded-full bg-success"
                  : "size-2 shrink-0 rounded-full bg-warning"
              }
            />
            <span>
              {isDevMode
                ? "Development mode · Local in-memory bootstrap active"
                : "Production mode · Backend bootstrap required"}
            </span>
          </div>
        </aside>

        {/* Right registration panel */}
        <section className="flex flex-col justify-center bg-card p-6 sm:p-8 lg:p-10">
          {children}
        </section>
      </div>
    </main>
  );
}
