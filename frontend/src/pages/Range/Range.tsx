import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  Box,
  Button,
  Grid,
  Paper,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import { financeApi, YearlyCategorySummary } from "@/api/finance.api";
import { MetricCard, MetricCardSkeleton } from "@/components/finance/MetricCard";
import { PageHero } from "@/components/finance/PageHero";
import { currency, currencyWithCents, signedCurrency } from "@/components/finance/financeFormat";
import { WidgetCard } from "@/components/finance/WidgetCard";
import { BalanceCashflowComboChart, BalanceTrendChart, ChartSkeleton, IncomeExpenseChart } from "@/components/finance/PeriodCharts";

function isoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function today(): string {
  return isoDate(new Date());
}

function yearStart(): string {
  const now = new Date();
  return `${now.getFullYear()}-01-01`;
}

function daysAgo(days: number): string {
  const value = new Date();
  value.setDate(value.getDate() - days);
  return isoDate(value);
}

function formatRangeDate(value: string): string {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function calendarMonthCount(from: string, to: string): number {
  const [fromYear, fromMonth] = from.split("-").map(Number);
  const [toYear, toMonth] = to.split("-").map(Number);
  return Math.max(1, (toYear - fromYear) * 12 + toMonth - fromMonth + 1);
}

interface CategoryNode {
  row: YearlyCategorySummary;
  children: CategoryNode[];
}

function categoryRows(rows: YearlyCategorySummary[]): YearlyCategorySummary[] {
  const nodes = new Map<string, CategoryNode>();
  rows.forEach((row) => nodes.set(row.categoryId ?? "uncategorized", { row, children: [] }));

  const roots: CategoryNode[] = [];
  nodes.forEach((node) => {
    const parent = node.row.categoryPath[node.row.depth - 1];
    const parentNode = parent ? nodes.get(parent.id) : null;
    if (parentNode) parentNode.children.push(node);
    else roots.push(node);
  });

  const sort = (items: CategoryNode[]) => {
    items.sort((a, b) => b.row.amount - a.row.amount || a.row.categoryName.localeCompare(b.row.categoryName));
    items.forEach((item) => sort(item.children));
  };
  sort(roots);

  const flattened: YearlyCategorySummary[] = [];
  const visit = (node: CategoryNode) => {
    flattened.push(node.row);
    node.children.forEach(visit);
  };
  roots.forEach(visit);
  return flattened;
}

export function RangeReport() {
  const [draftFrom, setDraftFrom] = useState(yearStart);
  const [draftTo, setDraftTo] = useState(today);
  const [range, setRange] = useState({ from: yearStart(), to: today() });
  const rangeLimit = new Date(`${draftFrom}T00:00:00Z`);
  rangeLimit.setUTCFullYear(rangeLimit.getUTCFullYear() + 5);
  const tooLong = Date.parse(`${draftTo}T00:00:00Z`) > rangeLimit.getTime();
  const invalidRange = !draftFrom || !draftTo || draftFrom > draftTo || tooLong;

  const rangeQuery = useQuery({
    queryKey: ["finance", "range-summary", range.from, range.to],
    queryFn: () => financeApi.dateRangeSummary(range.from, range.to),
  });
  const data = rangeQuery.data;
  const reportedMonths = (data?.months ?? []).map((month) => ({
    ...month,
    startingBalance: month.startingBalance ?? null,
    endingBalance: month.endingBalance ?? null,
  }));
  const monthsByKey = new Map(reportedMonths.map((month) => [month.monthYear, month]));
  if (reportedMonths.length > 0) {
    const date = new Date(`${range.from.slice(0, 7)}-01T00:00:00Z`);
    while (date.toISOString().slice(0, 7) <= range.to.slice(0, 7)) {
      const monthYear = date.toISOString().slice(0, 7);
      if (!monthsByKey.has(monthYear)) monthsByKey.set(monthYear, {
        monthYear,
        monthLabel: date.toLocaleString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }),
        income: 0, expenses: 0, net: 0, transactionCount: 0, startingBalance: null, endingBalance: null,
      });
      date.setUTCMonth(date.getUTCMonth() + 1);
    }
  }
  const months = [...monthsByKey.values()].sort((a, b) => a.monthYear.localeCompare(b.monthYear));
  const rows = useMemo(() => categoryRows(data?.categorySpend ?? []), [data?.categorySpend]);
  const monthCount = calendarMonthCount(range.from, range.to);

  const applyRange = (from: string, to: string) => {
    setDraftFrom(from);
    setDraftTo(to);
    setRange({ from, to });
  };

  return (
    <Box>
      <PageHero
        eyebrow="Reports"
        title="Custom range"
        actions={(
          <Typography color="text.secondary" sx={{ fontWeight: 750 }}>
            {formatRangeDate(range.from)} – {formatRangeDate(range.to)}
          </Typography>
        )}
      />

      <Paper variant="outlined" sx={{ p: 2, mb: 2, borderRadius: 1, borderColor: "divider", bgcolor: "background.paper" }}>
        <Box sx={{ display: "flex", alignItems: "end", gap: 1.5, flexWrap: "wrap" }}>
          <TextField
            label="From"
            type="date"
            size="small"
            value={draftFrom}
            onChange={(event) => setDraftFrom(event.target.value)}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: draftTo || today() } }}
          />
          <TextField
            label="To"
            type="date"
            size="small"
            value={draftTo}
            onChange={(event) => setDraftTo(event.target.value)}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: draftFrom, max: today() } }}
          />
          <Button
            variant="contained"
            startIcon={<FilterAltOutlinedIcon />}
            disabled={invalidRange}
            onClick={() => setRange({ from: draftFrom, to: draftTo })}
          >
            Apply
          </Button>
          <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap", ml: { lg: "auto" } }}>
            <Button size="small" variant="outlined" onClick={() => applyRange(daysAgo(29), today())}>Last 30 days</Button>
            <Button size="small" variant="outlined" onClick={() => applyRange(daysAgo(89), today())}>Last 90 days</Button>
            <Button size="small" variant="outlined" onClick={() => applyRange(yearStart(), today())}>Year to date</Button>
          </Box>
        </Box>
        {invalidRange && <Typography color="error.main" variant="caption" sx={{ display: "block", mt: 1 }}>{tooLong ? "Choose a range of five years or less." : "Choose a valid date range."}</Typography>}
      </Paper>

      {rangeQuery.isError && <Alert severity="error" sx={{ mb: 2 }}>Failed to load the selected date range.</Alert>}

      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid size={{ xs: 12, sm: 6, lg: 2.4 }}>{rangeQuery.isLoading ? <MetricCardSkeleton /> : <MetricCard label="Income" value={currency(data?.totals.income ?? 0)} tone="good" />}</Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 2.4 }}>{rangeQuery.isLoading ? <MetricCardSkeleton /> : <MetricCard label="Expenses" value={currency(data?.totals.expenses ?? 0)} tone="bad" />}</Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 2.4 }}>{rangeQuery.isLoading ? <MetricCardSkeleton /> : <MetricCard label="Net" value={signedCurrency(data?.totals.net ?? 0)} tone={(data?.totals.net ?? 0) >= 0 ? "good" : "bad"} />}</Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 2.4 }}>{rangeQuery.isLoading ? <MetricCardSkeleton /> : <MetricCard label="Average per day" value={currencyWithCents(data?.totals.averageDailySpend ?? 0)} helper={`${data?.days ?? 0} calendar days`} />}</Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 2.4 }}>{rangeQuery.isLoading ? <MetricCardSkeleton /> : <MetricCard label="Transactions" value={(data?.transactionCount ?? 0).toLocaleString()} helper={`${data?.months.length ?? 0} active months`} />}</Grid>
      </Grid>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 5 }}>
          <WidgetCard title="Monthly breakdown" meta={<Typography variant="caption" color="text.secondary">Selected dates only</Typography>}>
            <TableContainer sx={{ maxHeight: 520 }}>
              <Table stickyHeader size="small">
                <TableHead><TableRow><TableCell>Month</TableCell><TableCell align="right">Income</TableCell><TableCell align="right">Expenses</TableCell><TableCell align="right">Net</TableCell><TableCell align="right">Starting balance</TableCell><TableCell align="right">Ending balance</TableCell></TableRow></TableHead>
                <TableBody>
                  {rangeQuery.isLoading ? Array.from({ length: 5 }, (_, index) => <TableRow key={index}><TableCell colSpan={6}><Skeleton height={28} /></TableCell></TableRow>) :
                    (data?.months.length ?? 0) === 0 ? <TableRow><TableCell colSpan={6}><Typography color="text.secondary" sx={{ py: 3, textAlign: "center" }}>No transactions in this range.</Typography></TableCell></TableRow> :
                      data?.months.map((month) => <TableRow key={month.monthYear} hover><TableCell sx={{ fontWeight: 800 }}>{month.monthLabel}</TableCell><TableCell align="right">{currency(month.income)}</TableCell><TableCell align="right">{currency(month.expenses)}</TableCell><TableCell align="right" sx={{ color: month.net >= 0 ? "success.main" : "primary.main", fontWeight: 800 }}>{signedCurrency(month.net)}</TableCell><TableCell align="right">{month.startingBalance == null ? "—" : currency(month.startingBalance)}</TableCell><TableCell align="right">{month.endingBalance == null ? "—" : currency(month.endingBalance)}</TableCell></TableRow>)}
                </TableBody>
              </Table>
            </TableContainer>
          </WidgetCard>
        </Grid>

        <Grid size={{ xs: 12, lg: 7 }}>
          <WidgetCard title="Spend by category" meta={<Typography variant="caption" color="text.secondary">{rows.length} categories · {monthCount} months</Typography>}>
            <TableContainer sx={{ maxHeight: 520 }}>
              <Table stickyHeader size="small" sx={{ minWidth: 700 }}>
                <TableHead><TableRow><TableCell>Category</TableCell><TableCell align="right">Amount</TableCell><TableCell align="right">Avg / month</TableCell><TableCell align="right">Txns</TableCell><TableCell align="right">%</TableCell></TableRow></TableHead>
                <TableBody>
                  {rangeQuery.isLoading ? Array.from({ length: 7 }, (_, index) => <TableRow key={index}><TableCell colSpan={5}><Skeleton height={28} /></TableCell></TableRow>) :
                    rows.length === 0 ? <TableRow><TableCell colSpan={5}><Typography color="text.secondary" sx={{ py: 3, textAlign: "center" }}>No expenses in this range.</Typography></TableCell></TableRow> :
                      rows.map((row) => <TableRow key={row.categoryId ?? "uncategorized"} hover><TableCell sx={{ pl: 1.5 + row.depth * 2.25, fontWeight: row.depth === 0 ? 850 : 650 }}>{row.categoryName}</TableCell><TableCell align="right" sx={{ color: "primary.main", fontWeight: 800 }}>{currency(row.amount)}</TableCell><TableCell align="right" sx={{ fontWeight: 700 }}>{currencyWithCents(row.amount / monthCount)}</TableCell><TableCell align="right">{row.count}</TableCell><TableCell align="right">{(data?.totals.expenses ?? 0) > 0 ? `${((row.amount / (data?.totals.expenses ?? 1)) * 100).toFixed(1)}%` : "0%"}</TableCell></TableRow>)}
                </TableBody>
              </Table>
            </TableContainer>
          </WidgetCard>
        </Grid>
      </Grid>
      <Grid container spacing={2} sx={{ mt: 2 }}>
        {rangeQuery.isLoading ? <Grid size={12}><ChartSkeleton title="Monthly charts" /></Grid> : months.length > 0 && <>
          <Grid size={12}><IncomeExpenseChart months={months} /></Grid>
          <Grid size={12}><BalanceTrendChart months={months} /></Grid>
          <Grid size={12}><BalanceCashflowComboChart months={months} /></Grid>
        </>}
      </Grid>
    </Box>
  );
}
