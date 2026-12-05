import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as healthApi from "../../api/health";
import { Dashboard } from "../Dashboard";

function renderDashboard() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Dashboard pollingIntervalMs={5000} />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("Dashboard", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders healthy status, pod replicas, simulated badges, and quick links", async () => {
    vi.spyOn(healthApi, "getSystemStatus").mockResolvedValue({
      service: "kubesentry",
      status: "healthy",
      environment: "local",
      replicas: 2,
      uptime_seconds: 125,
      version: "0.1.0",
      alerts: [],
      remediation: { enabled: false, dry_run: true },
      is_simulated: true,
    });

    vi.spyOn(healthApi, "getMetricsSummary").mockResolvedValue({
      request_rate: 4.5,
      error_rate: 0.0,
      p95_latency_ms: 42,
      cpu_usage_percent: 28.4,
      memory_usage_percent: 45.2,
      pod_restarts: 0,
      available_replicas: 2,
      desired_replicas: 2,
      is_simulated: true,
    });

    renderDashboard();

    await waitFor(() => {
      expect(screen.getByText("2 / 2 Ready")).toBeInTheDocument();
    });

    expect(screen.getAllByText("Healthy").length).toBeGreaterThan(0);
    expect(screen.getByText("4.5 req/s")).toBeInTheDocument();
    expect(screen.getByText("42 ms")).toBeInTheDocument();
    expect(screen.getAllByText("Simulated data").length).toBeGreaterThan(0);
    expect(screen.getByText("Grafana Dashboards")).toBeInTheDocument();
    expect(screen.getByText("No active alerts")).toBeInTheDocument();
  });

  it("displays an error alert with retry button when API calls fail", async () => {
    const statusSpy = vi
      .spyOn(healthApi, "getSystemStatus")
      .mockRejectedValue(new Error("Unable to reach KubeSentry API"));
    vi.spyOn(healthApi, "getMetricsSummary").mockRejectedValue(
      new Error("Unable to reach KubeSentry API")
    );

    renderDashboard();

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });

    expect(screen.getByText("Backend Connection Error")).toBeInTheDocument();
    expect(screen.getAllByText("Down").length).toBeGreaterThan(0);

    const alertBanner = screen.getByRole("alert");
    const retryButton = within(alertBanner).getByRole("button", { name: /retry/i });
    await userEvent.click(retryButton);
    expect(statusSpy).toHaveBeenCalledTimes(2);
  });
});
