import { Menu, Moon, RefreshCw, Sun } from "lucide-react";
import type { ThemeMode } from "../../types/api";
import { Button } from "../ui/Button";
import { StatusBadge } from "../ui/StatusBadge";

interface TopbarProps {
  title: string;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenMobileMenu: () => void;
  onRefresh?: () => void;
  isConnected: boolean;
  isFetching?: boolean;
}

export function Topbar({
  title,
  theme,
  onToggleTheme,
  onOpenMobileMenu,
  onRefresh,
  isConnected,
  isFetching = false,
}: TopbarProps) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90 sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          {title}
        </h1>
      </div>

      <div className="flex items-center gap-2.5">
        <StatusBadge
          variant={isConnected ? "healthy" : "down"}
          label={isConnected ? "API Connected" : "API Unreachable"}
          pulse={isConnected}
        />

        {onRefresh && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onRefresh}
            aria-label="Refresh telemetry"
            title="Refresh telemetry"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
          </Button>
        )}

        <Button
          variant="ghost"
          size="sm"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
          title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
      </div>
    </header>
  );
}
