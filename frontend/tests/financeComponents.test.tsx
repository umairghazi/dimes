import { createTheme, ThemeProvider } from "@mui/material";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MetricCard, MetricCardSkeleton } from "@/components/finance/MetricCard";
import { MonthSwitcher } from "@/components/finance/MonthSwitcher";
import { PageHero } from "@/components/finance/PageHero";
import { ChartSkeleton, WidgetCard } from "@/components/finance/WidgetCard";

function renderWithTheme(node: React.ReactNode) {
  return render(<ThemeProvider theme={createTheme()}>{node}</ThemeProvider>);
}

describe("shared finance components", () => {
  it("renders metric content and optional helper text", () => {
    renderWithTheme(<MetricCard label="Expenses" value="$1,234" helper="12 transactions" tone="bad" />);
    expect(screen.getByText("Expenses")).toBeVisible();
    expect(screen.getByText("$1,234")).toBeVisible();
    expect(screen.getByText("12 transactions")).toBeVisible();
  });

  it("renders labeled and unlabeled metric skeletons", () => {
    const { rerender } = renderWithTheme(<MetricCardSkeleton label="Income" />);
    expect(screen.getByText("Income")).toBeVisible();
    rerender(<ThemeProvider theme={createTheme()}><MetricCardSkeleton /></ThemeProvider>);
    expect(screen.queryByText("Income")).not.toBeInTheDocument();
  });

  it("calls month navigation handlers and honors the disabled state", async () => {
    const user = userEvent.setup();
    const previous = vi.fn();
    const next = vi.fn();
    const { rerender } = renderWithTheme(<MonthSwitcher label="September 2026" onPrevious={previous} onNext={next} />);
    const buttons = screen.getAllByRole("button");
    await user.click(buttons[0]);
    await user.click(buttons[1]);
    expect(previous).toHaveBeenCalledOnce();
    expect(next).toHaveBeenCalledOnce();

    rerender(<ThemeProvider theme={createTheme()}><MonthSwitcher label="September 2026" onPrevious={previous} onNext={next} nextDisabled /></ThemeProvider>);
    expect(screen.getAllByRole("button")[1]).toBeDisabled();
  });

  it("renders page hero and widget composition", () => {
    renderWithTheme(<>
      <PageHero eyebrow="Overview" title="September 2026" description="Monthly position" actions={<button>Manage</button>} variant="warm" />
      <WidgetCard title="Spend" meta={<span>31 days</span>}><div>Chart</div></WidgetCard>
      <ChartSkeleton title="Loading chart" />
    </>);
    ["Overview", "September 2026", "Monthly position", "Manage", "Spend", "31 days", "Chart", "Loading chart"]
      .forEach((text) => expect(screen.getByText(text)).toBeInTheDocument());
  });
});
