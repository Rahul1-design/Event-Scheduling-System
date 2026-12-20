import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Archivo_Narrow, Source_Sans_3 } from "next/font/google";
import { AmbientEffects } from "@/components/AmbientEffects";
import { SiteHeader } from "@/components/SiteHeader";
import { SmoothScroll } from "@/components/SmoothScroll";
import { AuthProvider } from "@/lib/auth";
import { ThemeProvider } from "@/lib/theme";
import { ToastProvider } from "@/lib/toast";
import "./globals.css";

const sourceSans = Source_Sans_3({
  variable: "--font-source-sans",
  subsets: ["latin"],
});

const archivoNarrow = Archivo_Narrow({
  variable: "--font-archivo-narrow",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Event Scheduling System",
  description: "Schedule venues, events, bookings, and e-tickets.",
};

const themeScript = `(function(){try{var stored=localStorage.getItem("theme");var dark=stored?stored==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",dark);document.documentElement.style.colorScheme=dark?"dark":"light";}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${sourceSans.variable} ${archivoNarrow.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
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
              <Suspense
                fallback={<div className="site-header h-14" />}
              >
                <SiteHeader />
              </Suspense>

              <main id="main-content" className="relative z-10 mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
                {children}
              </main>
            </ToastProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
