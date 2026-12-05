import { useQueryClient } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PageShell } from "./components/layout/PageShell";
import { Card } from "./components/ui/Card";
import { useHealth } from "./hooks/useHealth";
import { useControlCenterSettings } from "./hooks/usePolling";
import { Dashboard } from "./pages/Dashboard";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 2000,
    },
  },
});

const ROUTE_TITLES: Record<string, string> = {
  "/": "Operations Dashboard",
  "/service-control": "Service Control",
  "/alerts": "Alerts",
  "/remediation": "Automated Remediation",
  "/settings": "Control Center Settings",
};

function PendingPagePlaceholder({ name }: { name: string }) {
  return (
    <Card
      title={name}
      subtitle="Pending next implementation milestone"
    >
      <p className="text-sm text-slate-600 dark:text-slate-400">
        The <span className="font-semibold text-slate-900 dark:text-slate-100">{name}</span> page
        will be built next once the Control Center scaffolding and Dashboard are reviewed and approved.
      </p>
    </Card>
  );
}

function ControlCenterShell() {
  const location = useLocation();
  const rqClient = useQueryClient();
  const { settings, toggleTheme } = useControlCenterSettings();
  const healthQuery = useHealth(settings.pollingIntervalMs);

  const pageTitle = ROUTE_TITLES[location.pathname] ?? "KubeSentry Control Center";

  return (
    <PageShell
      title={pageTitle}
      theme={settings.theme}
      onToggleTheme={toggleTheme}
      onRefresh={() => {
        void rqClient.invalidateQueries();
      }}
      isConnected={!healthQuery.isError && Boolean(healthQuery.data)}
      isFetching={healthQuery.isFetching}
    >
      <Routes>
        <Route path="/" element={<Dashboard pollingIntervalMs={settings.pollingIntervalMs} />} />
        <Route path="/service-control" element={<PendingPagePlaceholder name="Service Control" />} />
        <Route path="/alerts" element={<PendingPagePlaceholder name="Alerts" />} />
        <Route path="/remediation" element={<PendingPagePlaceholder name="Remediation" />} />
        <Route path="/settings" element={<PendingPagePlaceholder name="Settings" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </PageShell>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ControlCenterShell />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
