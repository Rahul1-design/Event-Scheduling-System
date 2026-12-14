import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Archivo_Narrow, Source_Sans_3 } from "next/font/google";
import { SiteHeader } from "@/components/SiteHeader";
import { Snowfall } from "@/components/Snowfall";
import { AuthProvider } from "@/lib/auth";
import "./globals.css";
import FallingLeaves from "./ui/FallingLeaves";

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

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${sourceSans.variable} ${archivoNarrow.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <Snowfall />
        <FallingLeaves />

        <AuthProvider>
          <Suspense
            fallback={<div className="site-header h-[3.5rem] bg-nav" />}
          >
            <SiteHeader />
          </Suspense>

          <main className="relative z-10 mx-auto w-full max-w-6xl px-4 py-8 sm:py-10">
            {children}
          </main>
        </AuthProvider>
      </body>
    </html>
  );
}
