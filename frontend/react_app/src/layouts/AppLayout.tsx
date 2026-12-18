import { Outlet, useLocation } from "react-router-dom";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Header } from "@/components/Header";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { AppLockGate } from "@/components/LockScreen";
import { AppLockProvider } from "@/contexts/AppLockContext";
import { AppShellProvider } from "@/contexts/AppShellContext";
import { ToastProvider } from "@/contexts/ToastContext";

export function AppLayout() {
  const location = useLocation();
  return (
    <ToastProvider>
      <AppShellProvider>
        <AppLockProvider>
          <AppLockGate>
            <div className="flex min-h-dvh flex-col bg-app text-app max-sm:h-dvh max-sm:overflow-hidden">
              <Header />
              <div className="min-h-0 flex-1 max-sm:overflow-y-auto max-sm:overscroll-y-contain">
                <ErrorBoundary key={location.pathname}>
                  <Outlet />
                </ErrorBoundary>
              </div>
              <MobileBottomNav />
            </div>
          </AppLockGate>
        </AppLockProvider>
      </AppShellProvider>
    </ToastProvider>
  );
}
