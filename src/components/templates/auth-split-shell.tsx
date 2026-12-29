import type { CSSProperties, ReactNode } from "react";

import { cn } from "@/lib/utils";

export type EditorialHighlight = {
  index: string;
  title: string;
  description: string;
};

type AuthSplitShellProps = {
  variant: "login" | "setup";
  eyebrow: string;
  headline: string;
  headlineAccent?: string;
  intro: string;
  highlights: readonly EditorialHighlight[];
  highlightsLabel?: string;
  footerText: string;
  children: ReactNode;
};

const SERIF = "font-[Georgia,'Times_New_Roman',Times,serif]";

const SCOPED_LIGHT_VARS = {
  "--background": "#fbf3e2",
  "--foreground": "#0b1a44",
  "--card": "#ffffff",
  "--card-foreground": "#0b1a44",
  "--muted": "#f8f4ea",
  "--muted-foreground": "#475569",
  "--border": "#e3d9c6",
  "--input": "#d6cbb5",
  "--success": "#047857",
  "--warning": "#a8430f",
  "--info": "#1d4ed8",
  "--destructive": "#dc2626",
  "--ring": "#04153d",
} as CSSProperties;

/**
 * Pure CSS architectural backdrop inspired by classical campus colonnades and
 * editorial drafting geometry — no external images or dependencies.
 */
function ArchitecturalBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Subtle diagonal drafting grid */}
      <div
        className="absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #d9a35b 1px, transparent 1px), linear-gradient(to bottom, #d9a35b 1px, transparent 1px)",
          backgroundSize: "72px 72px",
        }}
      />

      {/* Classical portico arches echoing campus architecture */}
      <div className="absolute -bottom-28 -right-24 hidden h-[28rem] w-[28rem] rounded-t-full border border-[#d9a35b]/18 lg:block" />
      <div className="absolute -bottom-28 right-12 hidden h-[22rem] w-[18rem] rounded-t-full border border-[#d9a35b]/12 lg:block" />
      <div className="absolute -bottom-28 -right-4 hidden h-[17rem] w-[14rem] rounded-t-full border border-[#d9a35b]/10 bg-[#d9a35b]/[0.025] lg:block" />

      {/* Quiet radial depth at upper corner */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 80% 60% at 15% 10%, rgba(217,163,91,0.09), transparent 60%)",
        }}
      />
    </div>
  );
}

function CrestEmblem() {
  return (
    <div
      aria-hidden="true"
      className="relative flex size-14 shrink-0 items-center justify-center rounded-full border border-[#d9a35b]/80 bg-[#04153d] p-1"
    >
      <div className="flex size-full items-center justify-center rounded-full border border-[#d9a35b]/45 bg-[#d9a35b]/10">
        <span
          className={cn(
            SERIF,
            "text-2xl font-bold leading-none tracking-tight text-[#d9a35b]",
          )}
        >
          G
        </span>
      </div>
    </div>
  );
}

export function AuthSplitShell({
  variant,
  eyebrow,
  headline,
  headlineAccent,
  intro,
  highlights,
  highlightsLabel,
  footerText,
  children,
}: AuthSplitShellProps) {
  const isLogin = variant === "login";

  return (
    <main className="min-h-screen w-full overflow-x-clip bg-[#fbf3e2] text-[#0b1a44]">
      <div
        className={cn(
          "grid min-h-screen w-full grid-cols-1",
          isLogin
            ? "lg:grid-cols-[minmax(0,1.26fr)_minmax(24rem,0.74fr)]"
            : "lg:grid-cols-[minmax(20rem,0.72fr)_minmax(0,1.28fr)]",
        )}
      >
        {/* Left Editorial Navy Panel */}
        <aside className="relative flex flex-col justify-between gap-8 border-b-4 border-[#d9a35b] bg-[#04153d] px-6 py-7 text-slate-50 sm:px-10 sm:py-9 lg:border-b-0 lg:border-r-4 lg:px-12 lg:py-12 xl:px-16 xl:py-14">
          <ArchitecturalBackdrop />

          {/* Top School Identity */}
          <div className="relative z-10 flex items-center gap-4">
            <CrestEmblem />
            <div className="min-w-0">
              <p
                className={cn(
                  SERIF,
                  "text-sm font-bold uppercase leading-snug tracking-[0.11em] text-white sm:text-base",
                )}
              >
                SHRI M. RAIZADA GLOBAL SCHOOL
              </p>
              <div className="mt-1 flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="h-px w-6 bg-[#d9a35b]/80"
                />
                <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#d9a35b]">
                  Digital Campus ERP
                </span>
              </div>
            </div>
          </div>

          {/* Editorial Headline & Highlights */}
          <div
            className={cn(
              "relative z-10 flex flex-col",
              isLogin ? "my-auto gap-8 py-2 lg:gap-10" : "my-auto gap-7 py-2",
            )}
          >
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="h-px w-8 bg-[#d9a35b]" />
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#d9a35b]">
                  {eyebrow}
                </p>
              </div>

              <h2
                className={cn(
                  SERIF,
                  "font-normal tracking-[-0.02em] text-white",
                  isLogin
                    ? "max-w-xl text-4xl leading-[1.08] sm:text-5xl xl:text-[3.5rem]"
                    : "max-w-md text-3xl leading-[1.12] sm:text-4xl",
                )}
              >
                {headline}
                {headlineAccent ? (
                  <>
                    {" "}
                    <span className="italic text-[#d9a35b]">
                      {headlineAccent}
                    </span>
                  </>
                ) : null}
              </h2>

              <p
                className={cn(
                  "text-sm leading-relaxed text-slate-200/80",
                  isLogin ? "max-w-lg sm:text-[15px]" : "max-w-sm",
                )}
              >
                {intro}
              </p>
            </div>

            {/* Academic Highlights / Onboarding Ledger */}
            <div className="hidden space-y-4 lg:block">
              {highlightsLabel ? (
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-300/70">
                  {highlightsLabel}
                </p>
              ) : null}

              <ul
                className={cn(
                  "grid gap-x-8 gap-y-5",
                  isLogin ? "grid-cols-2 max-w-xl" : "grid-cols-1 max-w-sm",
                )}
              >
                {highlights.map((item) => (
                  <li
                    key={item.title}
                    className="border-t border-[#d9a35b]/35 pt-3.5"
                  >
                    <p
                      className={cn(
                        SERIF,
                        "text-xs font-semibold tracking-[0.14em] text-[#d9a35b]",
                      )}
                    >
                      {item.index}
                    </p>
                    <p className="mt-1 text-sm font-semibold tracking-tight text-white">
                      {item.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-200/75">
                      {item.description}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Subtle Footer Rule */}
          <div className="relative z-10 flex items-center justify-between gap-4 border-t border-white/15 pt-4 text-[11px] tracking-[0.04em] text-slate-300/75">
            <span className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-1.5 shrink-0 rounded-full bg-[#d9a35b]"
              />
              {footerText}
            </span>
          </div>
        </aside>

        {/* Right Cream Form Canvas */}
        <section
          style={SCOPED_LIGHT_VARS}
          className={cn(
            "relative flex flex-col justify-center bg-[#fbf3e2] px-5 py-8 sm:px-8 sm:py-12",
            isLogin ? "lg:px-10 xl:px-14" : "lg:px-12 xl:px-20",
          )}
        >
          {/* Subtle top corner architectural hairline on cream canvas */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-[#d9a35b]/40 via-[#e3d9c6]/60 to-transparent"
          />

          <div
            className={cn(
              "mx-auto w-full",
              isLogin ? "max-w-[26.5rem]" : "max-w-[40rem]",
            )}
          >
            {children}
          </div>
        </section>
      </div>
    </main>
  );
}
