import type { Metadata } from "next";
import { Suspense } from "react";
import { Public_Sans } from "next/font/google";
import { SiteHeader } from "@/components/SiteHeader";
import { AuthProvider } from "@/lib/auth";
import "./globals.css";

const publicSans = Public_Sans({
  variable: "--font-public-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Event Scheduling System",
  description: "Schedule venues, events, bookings, and e-tickets.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${publicSans.variable} h-full antialiased`}>
      <body className="min-h-full">
        <AuthProvider>
          <Suspense fallback={<div className="h-[3.25rem] border-b border-line bg-surface" />}>
            <SiteHeader />
          </Suspense>
          <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:py-10">{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
