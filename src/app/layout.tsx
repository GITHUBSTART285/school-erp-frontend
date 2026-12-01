import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "School ERP | Admin Panel",
    template: "%s | School ERP",
  },
  description:
    "School ERP Admin Panel - Manage students, teachers, academics, attendance, fees and more.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-IN"
      className={`${fraunces.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body
        className={`${inter.className} flex min-h-full flex-col bg-paper text-ink`}
        suppressHydrationWarning
      >
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
}