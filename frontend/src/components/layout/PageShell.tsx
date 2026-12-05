import { useState, type ReactNode } from "react";
import type { ThemeMode } from "../../types/api";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

interface PageShellProps {
  title: string;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onRefresh?: () => void;
  isConnected: boolean;
  isFetching?: boolean;
  children: ReactNode;
}

export function PageShell({
  title,
  theme,
  onToggleTheme,
  onRefresh,
  isConnected,
  isFetching,
  children,
}: PageShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          title={title}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onRefresh={onRefresh}
          isConnected={isConnected}
          isFetching={isFetching}
        />
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
