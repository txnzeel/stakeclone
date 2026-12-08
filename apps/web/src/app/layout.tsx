import type { Metadata, Viewport } from "next";
import { BRAND_NAME } from "@stakeclone/shared";
import { Suspense } from "react";
import { BetSlipDrawer } from "@/components/betslip-drawer";
import { SessionReminder } from "@/components/session-reminder";
import { DemoNotice, Footer } from "@/components/shell/footer";
import { Header } from "@/components/shell/header";
import { MobileNav } from "@/components/shell/mobile-nav";
import { SidebarNav, SidebarSkeleton } from "@/components/shell/sidebar";
import { AuthProvider } from "@/providers/auth";
import { BetSlipProvider } from "@/providers/betslip";
import { ToastProvider } from "@/providers/toast";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: `${BRAND_NAME} · Demo casino and sportsbook`, template: `%s · ${BRAND_NAME}` },
  description: `${BRAND_NAME} is a play-money demo of an online casino and sportsbook. No real money, ever.`,
};

export const viewport: Viewport = { themeColor: "#07110d" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full">
        <AuthProvider>
          <ToastProvider>
            <BetSlipProvider>
              <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-brand-ink">
                Skip to content
              </a>
              <DemoNotice />
              <Header />
              <div className="flex">
                <aside className="scrollbar-thin sticky top-16 hidden h-[calc(100vh-4rem)] w-60 shrink-0 overflow-y-auto border-r border-line px-3 py-5 lg:block">
                  <Suspense fallback={<SidebarSkeleton />}>
                    <SidebarNav />
                  </Suspense>
                </aside>
                <div className="min-w-0 flex-1 pb-20 lg:pb-0">
                  <main id="main" className="mx-auto w-full max-w-6xl px-4 py-6 lg:px-6 lg:py-8">
                    {children}
                  </main>
                  <Footer />
                </div>
              </div>
              <Suspense fallback={null}>
                <MobileNav />
              </Suspense>
              <BetSlipDrawer />
              <SessionReminder />
            </BetSlipProvider>
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
