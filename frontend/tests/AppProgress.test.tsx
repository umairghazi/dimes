import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AppProgress } from "@/components/layout/AppProgress";
import { useActivityStore } from "@/store/activityStore";

function renderProgress() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter><AppProgress /></MemoryRouter></QueryClientProvider>);
}

describe("AppProgress", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useActivityStore.setState({ pending: 0 });
  });

  afterEach(() => vi.useRealTimers());

  it("shows briefly for route transitions then hides", () => {
    renderProgress();
    expect(screen.getByRole("progressbar", { name: "Loading" })).toBeVisible();
    act(() => vi.advanceTimersByTime(250));
    expect(screen.queryByRole("progressbar", { name: "Loading" })).not.toBeInTheDocument();
  });

  it("stays visible while application activity is pending", () => {
    renderProgress();
    act(() => {
      useActivityStore.setState({ pending: 1 });
      vi.advanceTimersByTime(250);
    });
    expect(screen.getByRole("progressbar", { name: "Loading" })).toBeVisible();
    act(() => useActivityStore.setState({ pending: 0 }));
    expect(screen.queryByRole("progressbar", { name: "Loading" })).not.toBeInTheDocument();
  });
});
