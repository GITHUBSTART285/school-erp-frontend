import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * Shared Tailwind class variants for native HTML `<select>` controls.
 * Preserves native semantics, accessibility, and React Hook Form `register()`.
 */
export const nativeSelectVariants = cva(
  "h-9 w-full rounded-lg border border-input px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
  {
    variants: {
      variant: {
        field: "bg-background",
        filter: "bg-card",
      },
      invalid: {
        none: "",
        light:
          "aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20",
        full: "aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
      },
      disabledStyle: {
        none: "",
        default: "disabled:cursor-not-allowed disabled:opacity-50",
        muted: "disabled:cursor-not-allowed disabled:opacity-60",
      },
    },
    defaultVariants: {
      variant: "field",
      invalid: "none",
      disabledStyle: "none",
    },
  },
);

export type NativeSelectVariantProps = VariantProps<
  typeof nativeSelectVariants
>;

export function nativeSelectClassName(
  options?: NativeSelectVariantProps,
  extraClassName?: string,
): string {
  return cn(nativeSelectVariants(options), extraClassName);
}
