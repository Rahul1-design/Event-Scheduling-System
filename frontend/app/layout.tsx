import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Atkinson_Hyperlegible_Next, Schibsted_Grotesk } from "next/font/google";
import { AmbientEffects } from "@/components/AmbientEffects";
import { SiteHeader } from "@/components/SiteHeader";
import { SmoothScroll } from "@/components/SmoothScroll";
import { AuthProvider } from "@/lib/auth";
import { ThemeProvider } from "@/lib/theme";
import { ToastProvider } from "@/lib/toast";
import "./globals.css";

const atkinson = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson",
  subsets: ["latin"],
  display: "swap",
});

const schibsted = Schibsted_Grotesk({
  variable: "--font-schibsted",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Aangan",
  description: "Find venues, schedule events, manage bookings, and issue e-tickets.",
  icons: {
    icon: { url: "/brand%20name.png", type: "image/png" },
    shortcut: "/brand%20name.png",
    apple: "/brand%20name.png",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${atkinson.variable} ${schibsted.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <SmoothScroll />
        <AmbientEffects />
        <ThemeProvider>
          <AuthProvider>
            <ToastProvider>
              <a
                href="#main-content"
                className="sr-only z-[200] rounded-lg bg-primary px-4 py-2 font-semibold text-primary-contrast focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
              >
                Skip to content
              </a>
              <Suspense fallback={<div className="site-header h-[4.5rem]" />}>
                <SiteHeader />
              </Suspense>

              <main id="main-content" className="relative z-10 mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
                {children}
              </main>
            </ToastProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
