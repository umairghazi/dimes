import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  Box,
  Grid,
  IconButton,
  Paper,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { useNavigate } from "react-router-dom";
import { financeApi, YearlyCategorySummary } from "@/api/finance.api";
import { BalanceCashflowComboChart, BalanceTrendChart, ChartSkeleton, IncomeExpenseChart } from "@/components/finance/PeriodCharts";
import { useMonthStore } from "@/store/monthStore";
import { MetricCard } from "@/components/finance/MetricCard";
import { currency, currencyWithCents, signedCurrency } from "@/components/finance/financeFormat";

function currentYear(): number {
  return new Date().getFullYear();
}

function monthsInYearPeriod(year: number): number {
  const now = new Date();
  if (year < now.getFullYear()) return 12;
  if (year === now.getFullYear()) return now.getMonth() + 1;
  return 1;
}

function nullableCurrency(value: number | null): string {
  if (value === null) return "—";
  return currency(value);
}


interface YearlyCategoryTreeNode {
  row: YearlyCategorySummary;
  children: YearlyCategoryTreeNode[];
}

function categoryKey(row: YearlyCategorySummary): string {
  return row.categoryId ?? "uncategorized";
}

function toCategoryTreeRows(rows: YearlyCategorySummary[]): YearlyCategorySummary[] {
  const nodes = new Map<string, YearlyCategoryTreeNode>();

  rows.forEach((row) => {
    nodes.set(categoryKey(row), { row, children: [] });
  });

  const roots: YearlyCategoryTreeNode[] = [];
  nodes.forEach((node) => {
    const parentPart = node.row.categoryPath[node.row.depth - 1];
    const parentNode = parentPart ? nodes.get(parentPart.id) : null;
    if (parentNode) parentNode.children.push(node);
    else roots.push(node);
  });

  const sortNodes = (items: YearlyCategoryTreeNode[]) => {
    items.sort((a, b) => b.row.amount - a.row.amount || a.row.categoryName.localeCompare(b.row.categoryName));
    items.forEach((item) => sortNodes(item.children));
  };
  sortNodes(roots);

  const flattened: YearlyCategorySummary[] = [];
  const visit = (node: YearlyCategoryTreeNode) => {
    flattened.push(node.row);
    node.children.forEach(visit);
  };
  roots.forEach(visit);
  return flattened;
}

function CategorySpendTable({
  rows,
  totalExpenses,
  monthCount,
  isLoading,
}: {
  rows: YearlyCategorySummary[];
  totalExpenses: number;
  monthCount: number;
  isLoading: boolean;
}) {
  const treeRows = useMemo(() => toCategoryTreeRows(rows), [rows]);

  return (
    <Paper variant="outlined" sx={{ borderRadius: 1, overflow: "hidden", mb: 2, borderColor: "divider", bgcolor: "background.paper" }}>
      <Box sx={{ px: 1.5, py: 1.25, borderBottom: "1px solid", borderColor: "divider", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Typography variant="h5" sx={{ fontWeight: 900, color: "text.primary" }}>Yearly spend by category</Typography>
        <Typography variant="caption" color="text.secondary">{treeRows.length} categories · {monthCount} months</Typography>
      </Box>
      <TableContainer sx={{ maxHeight: 520 }}>
        <Table stickyHeader size="small" sx={{ minWidth: 840 }}>
          <TableHead>
            <TableRow>
              <TableCell>Category</TableCell>
              <TableCell align="right" sx={{ width: 140 }}>Amount</TableCell>
              <TableCell align="right" sx={{ width: 140 }}>Avg / month</TableCell>
              <TableCell align="right" sx={{ width: 100 }}>Txns</TableCell>
              <TableCell align="right" sx={{ width: 100 }}>%</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 6 }, (_, index) => (
                <TableRow key={index}>
                  <TableCell colSpan={5}><Skeleton height={28} /></TableCell>
                </TableRow>
              ))
            ) : treeRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <Typography color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
                    No expenses imported for this year.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              treeRows.map((row) => (
                <TableRow key={row.categoryId ?? "uncategorized"} hover>
                  <TableCell sx={{ fontWeight: row.depth === 0 ? 850 : 650, pl: 1 + row.depth * 2.25 }}>
                    {row.categoryName}
                  </TableCell>
                  <TableCell align="right" sx={{ color: "primary.main", fontWeight: 800 }}>{currency(row.amount)}</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>{currencyWithCents(row.amount / monthCount)}</TableCell>
                  <TableCell align="right">{row.count}</TableCell>
                  <TableCell align="right">{totalExpenses > 0 ? `${((row.amount / totalExpenses) * 100).toFixed(1)}%` : "0%"}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
}

export function Year() {
  const navigate = useNavigate();
  const setMonth = useMonthStore((state) => state.setMonth);
  const [year, setYear] = useState(currentYear());

  const yearlyQuery = useQuery({
    queryKey: ["finance", "yearly-summary", year],
    queryFn: () => financeApi.yearlySummary(year),
  });

  const data = yearlyQuery.data;
  const months = data?.months ?? [];
  const categorySpend = data?.categorySpend ?? [];
  const latestEndingBalance = useMemo(() => [...months].reverse().find((month) => month.endingBalance !== null)?.endingBalance ?? null, [months]);

  const openMonth = (monthYear: string) => {
    setMonth(monthYear);
    navigate("/");
  };

  return (
    <Box>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 2, gap: 2, flexWrap: "wrap" }}>
        <Box>
          <Typography variant="overline" color="primary.main" sx={{ fontWeight: 900 }}>Year to date</Typography>
          <Typography variant="h1" sx={{ fontWeight: 900 }}>{year}</Typography>
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, px: 1, py: 0.5, border: "1px solid", borderColor: "rgba(255,255,255,0.1)", borderRadius: 1, bgcolor: "background.paper" }}>
          <IconButton size="small" onClick={() => setYear((value) => value - 1)}>
            <ChevronLeftIcon />
          </IconButton>
          <Typography variant="subtitle1" sx={{ fontWeight: 760, minWidth: 88, textAlign: "center" }}>{year}</Typography>
          <IconButton size="small" onClick={() => setYear((value) => value + 1)} disabled={year >= currentYear()}>
            <ChevronRightIcon />
          </IconButton>
        </Box>
      </Box>

      {yearlyQuery.isError && <Alert severity="error" sx={{ mb: 2 }}>Failed to load yearly summary</Alert>}

      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid size={{ xs: 12, md: 3 }}>{yearlyQuery.isLoading ? <Skeleton height={110} /> : <MetricCard label="Income" value={currency(data?.totals.income ?? 0)} tone="good" />}</Grid>
        <Grid size={{ xs: 12, md: 3 }}>{yearlyQuery.isLoading ? <Skeleton height={110} /> : <MetricCard label="Expenses" value={currency(data?.totals.expenses ?? 0)} tone="bad" />}</Grid>
        <Grid size={{ xs: 12, md: 3 }}>{yearlyQuery.isLoading ? <Skeleton height={110} /> : <MetricCard label="Net" value={signedCurrency(data?.totals.net ?? 0)} tone={(data?.totals.net ?? 0) >= 0 ? "good" : "bad"} />}</Grid>
        <Grid size={{ xs: 12, md: 3 }}>{yearlyQuery.isLoading ? <Skeleton height={110} /> : <MetricCard label="Latest ending balance" value={nullableCurrency(latestEndingBalance)} />}</Grid>
      </Grid>

      <Paper variant="outlined" sx={{ borderRadius: 1, overflow: "hidden", mb: 2, borderColor: "divider", bgcolor: "background.paper" }}>
        <Box sx={{ px: 1.5, py: 1.25, borderBottom: "1px solid", borderColor: "divider", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Typography variant="h5" sx={{ fontWeight: 900, color: "text.primary" }}>Monthly breakdown</Typography>
          <Typography variant="caption" color="text.secondary">Click a month to open overview</Typography>
        </Box>
        <TableContainer>
          <Table size="small" sx={{ minWidth: 860 }}>
            <TableHead>
              <TableRow>
                <TableCell>Month</TableCell>
                <TableCell align="right">Income</TableCell>
                <TableCell align="right">Expenses</TableCell>
                <TableCell align="right">Net</TableCell>
                <TableCell align="right">Starting Balance</TableCell>
                <TableCell align="right">Ending Balance</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {yearlyQuery.isLoading ? (
                Array.from({ length: 6 }, (_, index) => (
                  <TableRow key={index}>
                    <TableCell colSpan={6}><Skeleton height={28} /></TableCell>
                  </TableRow>
                ))
              ) : (
                months.map((month) => (
                  <TableRow key={month.monthYear} hover onClick={() => openMonth(month.monthYear)} sx={{ cursor: "pointer" }}>
                    <TableCell sx={{ fontWeight: 800 }}>{month.monthLabel}</TableCell>
                    <TableCell align="right" sx={{ color: "success.main", fontWeight: 700 }}>{currency(month.income)}</TableCell>
                    <TableCell align="right" sx={{ color: "primary.main", fontWeight: 700 }}>{currency(month.expenses)}</TableCell>
                    <TableCell align="right" sx={{ color: month.net >= 0 ? "success.main" : "primary.main", fontWeight: 800 }}>{signedCurrency(month.net)}</TableCell>
                    <TableCell align="right">{nullableCurrency(month.startingBalance)}</TableCell>
                    <TableCell align="right">{nullableCurrency(month.endingBalance)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <CategorySpendTable
        rows={categorySpend}
        totalExpenses={data?.totals.expenses ?? 0}
        monthCount={monthsInYearPeriod(year)}
        isLoading={yearlyQuery.isLoading}
      />

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 6 }}>
          {yearlyQuery.isLoading ? <ChartSkeleton title="Monthly income vs expenses" /> : <IncomeExpenseChart months={months} />}
        </Grid>
        <Grid size={{ xs: 12, lg: 6 }}>
          {yearlyQuery.isLoading ? <ChartSkeleton title="Ending account balance" /> : <BalanceTrendChart months={months} />}
        </Grid>
        <Grid size={{ xs: 12 }}>
          {yearlyQuery.isLoading ? <ChartSkeleton title="Balance vs monthly cashflow" /> : <BalanceCashflowComboChart months={months} />}
        </Grid>
      </Grid>
    </Box>
  );
}
