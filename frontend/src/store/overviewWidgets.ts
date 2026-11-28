export const summaryWidgetOptions = [
  { id: "dailySpend", label: "Daily spend" },
  { id: "monthlyPlans", label: "Monthly plans" },
  { id: "categoryDrilldown", label: "Category drilldown" },
  { id: "categoryTree", label: "Category tree" },
  { id: "expenseBudget", label: "Expense budget" },
  { id: "incomeBudget", label: "Income budget" },
] as const;

type SummaryWidgetId = typeof summaryWidgetOptions[number]["id"];

const defaultSummaryWidgets: SummaryWidgetId[] = summaryWidgetOptions.map((widget) => widget.id);
export const summaryWidgetStorageKey = "dimes.summary.visibleWidgets";

export function loadVisibleSummaryWidgets(): Set<SummaryWidgetId> {
  try {
    const stored = window.localStorage.getItem(summaryWidgetStorageKey);
    const parsed = stored ? JSON.parse(stored) : defaultSummaryWidgets;
    if (!Array.isArray(parsed)) return new Set(defaultSummaryWidgets);
    const validIds = new Set(summaryWidgetOptions.map((widget) => widget.id));
    const visible = parsed.filter((id): id is SummaryWidgetId => validIds.has(id));
    return new Set(visible.length > 0 ? visible : defaultSummaryWidgets);
  } catch {
    return new Set(defaultSummaryWidgets);
  }
}
