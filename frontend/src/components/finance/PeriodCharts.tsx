import { useState } from "react";
import { Box, Paper, Skeleton, Typography, useTheme } from "@mui/material";
import type { YearlySummaryMonth } from "@/api/finance.api";
import { currency, signedCurrency } from "./financeFormat";

function axisMonthLabel(months: YearlySummaryMonth[], index: number): string {
  const step = Math.ceil(months.length / 12);
  if (index % step !== 0) return "";
  const month = months[index];
  const name = month.monthLabel.split(" ")[0];
  const spansYears = months[0].monthYear.slice(0, 4) !== months[months.length - 1].monthYear.slice(0, 4);
  return spansYears ? `${name} '${month.monthYear.slice(2, 4)}` : name;
}

function nullableCurrency(value: number | null): string {
  return value === null ? "—" : currency(value);
}

export function ChartSkeleton({ title }: { title: string }) {
  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 1, minHeight: 320, borderColor: "divider", bgcolor: "background.paper" }}>
      <Typography variant="h5" sx={{ fontWeight: 900, mb: 2 }}>{title}</Typography>
      <Skeleton variant="rectangular" height={240} sx={{ borderRadius: 1 }} />
    </Paper>
  );
}

export function IncomeExpenseChart({ months }: { months: YearlySummaryMonth[] }) {
  const theme = useTheme();
  const width = 920;
  const height = 300;
  const left = 74;
  const right = 24;
  const top = 30;
  const bottom = 54;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const max = Math.max(...months.flatMap((month) => [month.income, month.expenses]), 1);
  const min = Math.min(...months.flatMap((month) => [month.income, month.expenses]), 0);
  const valueY = (value: number) => top + (max - value) / (max - min) * plotHeight;
  const zeroY = valueY(0);
  const band = plotWidth / Math.max(months.length, 1);
  const barWidth = Math.min(24, band * 0.28);
  const ticks = [0, 0.5, 1];

  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 1, overflowX: "auto", borderColor: "divider", bgcolor: "background.paper" }}>
      <Typography variant="h5" sx={{ fontWeight: 900, mb: 1 }}>Monthly income vs expenses</Typography>
      <Box component="svg" viewBox={`0 0 ${width} ${height}`} sx={{ width: "100%", minWidth: 760, display: "block" }}>
        {ticks.map((tick) => {
          const y = top + plotHeight - tick * plotHeight;
          return (
            <g key={tick}>
              <line x1={left} x2={width - right} y1={y} y2={y} stroke="currentColor" opacity="0.12" />
              <text x={left - 10} y={y + 4} textAnchor="end" fontSize="12" fill="#b5bbcb">{currency(min + (max - min) * tick)}</text>
            </g>
          );
        })}
        <line x1={left} x2={width - right} y1={zeroY} y2={zeroY} stroke="#535b70" />
        {months.map((month, index) => {
          const x = left + band * index + band / 2;
          const incomeHeight = Math.abs(valueY(month.income) - zeroY);
          const expenseHeight = Math.abs(valueY(month.expenses) - zeroY);
          return (
            <g key={month.monthYear}>
              <rect x={x - barWidth - 2} y={Math.min(valueY(month.income), zeroY)} width={barWidth} height={incomeHeight} fill={theme.palette.success.main} rx="4">
                <title>{month.monthLabel} income: {currency(month.income)}</title>
              </rect>
              <rect x={x + 2} y={Math.min(valueY(month.expenses), zeroY)} width={barWidth} height={expenseHeight} fill={theme.palette.primary.main} rx="4">
                <title>{month.monthLabel} expenses: {currency(month.expenses)}</title>
              </rect>
              <text x={x} y={height - 24} textAnchor="middle" fontSize="12" fill="#b5bbcb">{axisMonthLabel(months, index)}</text>
            </g>
          );
        })}
        <text x={left + plotWidth / 2} y={height - 4} textAnchor="middle" fontSize="13" fontWeight="700" fill="#b5bbcb">Month</text>
      </Box>
    </Paper>
  );
}

interface BalanceChartPoint {
  month: YearlySummaryMonth;
  x: number;
  y: number;
  value: number;
}

function smoothPath(points: BalanceChartPoint[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  return points.reduce((path, point, index) => {
    if (index === 0) return `M ${point.x} ${point.y}`;

    const previous = points[index - 1];
    const next = points[index + 1] ?? point;
    const beforePrevious = points[index - 2] ?? previous;
    const tension = 0.18;
    const cp1x = previous.x + (point.x - beforePrevious.x) * tension;
    const cp1y = previous.y + (point.y - beforePrevious.y) * tension;
    const cp2x = point.x - (next.x - previous.x) * tension;
    const cp2y = point.y - (next.y - previous.y) * tension;

    return `${path} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${point.x} ${point.y}`;
  }, "");
}

export function BalanceTrendChart({ months }: { months: YearlySummaryMonth[] }) {
  const theme = useTheme();
  const [tooltip, setTooltip] = useState<BalanceChartPoint | null>(null);
  const points = months.filter((month) => month.endingBalance !== null);
  const width = 920;
  const height = 300;
  const left = 74;
  const right = 24;
  const top = 30;
  const bottom = 54;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const max = Math.max(...points.map((month) => month.endingBalance ?? 0), 1);
  const min = Math.min(...points.map((month) => month.endingBalance ?? 0), 0);
  const balanceY = (value: number) => top + (max - value) / (max - min) * plotHeight;
  const zeroY = balanceY(0);
  const band = plotWidth / Math.max(months.length, 1);
  const chartPoints: BalanceChartPoint[] = points.map((month) => {
    const index = months.findIndex((candidate) => candidate.monthYear === month.monthYear);
    const x = left + band * index + band / 2;
    const y = balanceY(month.endingBalance ?? 0);
    return { month, x, y, value: month.endingBalance ?? 0 };
  });
  const line = smoothPath(chartPoints);
  const area = chartPoints.length > 0
    ? `${line} L ${chartPoints[chartPoints.length - 1].x} ${zeroY} L ${chartPoints[0].x} ${zeroY} Z`
    : "";
  const tooltipWidth = 168;
  const tooltipHeight = 64;
  const tooltipX = tooltip ? Math.min(Math.max(tooltip.x + 12, left), width - right - tooltipWidth) : 0;
  const tooltipY = tooltip ? Math.max(top, tooltip.y - tooltipHeight - 12) : 0;

  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 1, overflowX: "auto", borderColor: "divider", bgcolor: "background.paper" }}>
      <Typography variant="h5" sx={{ fontWeight: 900, mb: 1 }}>Ending account balance</Typography>
      {points.length === 0 ? (
        <Typography color="text.secondary">No balances entered for this year.</Typography>
      ) : (
        <Box component="svg" viewBox={`0 0 ${width} ${height}`} sx={{ width: "100%", minWidth: 760, display: "block" }}>
          {[0, 0.5, 1].map((tick) => {
            const y = top + plotHeight - tick * plotHeight;
            return (
              <g key={tick}>
                <line x1={left} x2={width - right} y1={y} y2={y} stroke="currentColor" opacity="0.12" />
                <text x={left - 10} y={y + 4} textAnchor="end" fontSize="12" fill={theme.palette.text.secondary}>{currency(min + (max - min) * tick)}</text>
              </g>
            );
          })}
          <line x1={left} x2={width - right} y1={zeroY} y2={zeroY} stroke="#535b70" />
          {area && <path d={area} fill={`${theme.palette.secondary.main}1f`} />}
          <path d={line} fill="none" stroke={theme.palette.secondary.main} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          {months.map((month, index) => {
            const x = left + band * index + band / 2;
            if (month.endingBalance === null) {
              return <text key={month.monthYear} x={x} y={height - 24} textAnchor="middle" fontSize="12" fill={theme.palette.text.secondary}>{axisMonthLabel(months, index)}</text>;
            }
            const y = balanceY(month.endingBalance);
            const point = chartPoints.find((candidate) => candidate.month.monthYear === month.monthYear);
            return (
              <g key={month.monthYear}>
                <circle cx={x} cy={y} r="5" fill={tooltip?.month.monthYear === month.monthYear ? theme.palette.text.primary : theme.palette.secondary.main} />
                <circle
                  cx={x}
                  cy={y}
                  r="18"
                  fill="transparent"
                  onMouseEnter={() => point && setTooltip(point)}
                  onMouseMove={() => point && setTooltip(point)}
                  onMouseLeave={() => setTooltip(null)}
                />
                <text x={x} y={height - 24} textAnchor="middle" fontSize="12" fill="#b5bbcb">{axisMonthLabel(months, index)}</text>
              </g>
            );
          })}
          {tooltip && (
            <g pointerEvents="none">
              <rect
                x={tooltipX}
                y={tooltipY}
                width={tooltipWidth}
                height={tooltipHeight}
                rx="8"
                fill={theme.palette.background.default}
                stroke="rgba(255,255,255,0.18)"
              />
              <text x={tooltipX + 12} y={tooltipY + 23} fontSize="13" fontWeight="800" fill={theme.palette.text.primary}>
                {tooltip.month.monthLabel}
              </text>
              <text x={tooltipX + 12} y={tooltipY + 46} fontSize="14" fontWeight="900" fill={theme.palette.secondary.main}>
                {nullableCurrency(tooltip.value)}
              </text>
            </g>
          )}
          <text x={left + plotWidth / 2} y={height - 4} textAnchor="middle" fontSize="13" fontWeight="700" fill="#b5bbcb">Month</text>
        </Box>
      )}
    </Paper>
  );
}

export function BalanceCashflowComboChart({ months }: { months: YearlySummaryMonth[] }) {
  const theme = useTheme();
  const [tooltip, setTooltip] = useState<BalanceChartPoint | null>(null);
  const balanceMonths = months.filter((month) => month.endingBalance !== null);
  const width = 920;
  const height = 340;
  const left = 76;
  const right = 28;
  const top = 34;
  const bottom = 58;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const balanceMax = Math.max(...balanceMonths.map((month) => Math.abs(month.endingBalance ?? 0)), 1);
  const netMax = Math.max(...months.map((month) => Math.abs(month.net)), 1);
  const band = plotWidth / Math.max(months.length, 1);
  const barWidth = Math.min(34, band * 0.42);
  const zeroY = top + plotHeight / 2;
  const barScale = (plotHeight * 0.42) / netMax;
  const balancePoints: BalanceChartPoint[] = balanceMonths.map((month) => {
    const index = months.findIndex((candidate) => candidate.monthYear === month.monthYear);
    const x = left + band * index + band / 2;
    const y = zeroY - ((month.endingBalance ?? 0) / balanceMax) * plotHeight / 2;
    return { month, x, y, value: month.endingBalance ?? 0 };
  });
  const line = smoothPath(balancePoints);
  const tooltipWidth = 192;
  const tooltipHeight = 86;
  const tooltipX = tooltip ? Math.min(Math.max(tooltip.x + 12, left), width - right - tooltipWidth) : 0;
  const tooltipY = tooltip ? Math.max(top, tooltip.y - tooltipHeight - 12) : 0;

  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 1, overflowX: "auto", borderColor: "divider", bgcolor: "background.paper" }}>
      <Typography variant="h5" sx={{ fontWeight: 900, mb: 0.5 }}>Balance vs monthly cashflow</Typography>
      <Typography variant="caption" color="text.secondary">Bars show monthly net cashflow. Line shows ending account balance.</Typography>
      {balanceMonths.length === 0 ? (
        <Typography color="text.secondary" sx={{ mt: 2 }}>No balances entered for this year.</Typography>
      ) : (
        <Box component="svg" viewBox={`0 0 ${width} ${height}`} sx={{ width: "100%", minWidth: 760, display: "block", mt: 1 }}>
          {[0, 0.5, 1].map((tick) => {
            const y = top + plotHeight - tick * plotHeight;
            return (
              <g key={tick}>
                <line x1={left} x2={width - right} y1={y} y2={y} stroke="currentColor" opacity="0.1" />
                <text x={left - 10} y={y + 4} textAnchor="end" fontSize="12" fill="#b5bbcb">{currency(balanceMax * (2 * tick - 1))}</text>
              </g>
            );
          })}
          <line x1={left} x2={width - right} y1={zeroY} y2={zeroY} stroke="#535b70" strokeDasharray="4 6" />
          {months.map((month, index) => {
            const x = left + band * index + band / 2;
            const heightValue = Math.abs(month.net) * barScale;
            const y = month.net >= 0 ? zeroY - heightValue : zeroY;
            const fill = month.net >= 0 ? theme.palette.success.main : theme.palette.primary.main;
            return (
              <g key={month.monthYear}>
                <rect x={x - barWidth / 2} y={y} width={barWidth} height={heightValue} rx="5" fill={fill} opacity="0.58">
                  <title>{month.monthLabel} net cashflow: {signedCurrency(month.net)}</title>
                </rect>
                <text x={x} y={height - 25} textAnchor="middle" fontSize="12" fill="#b5bbcb">{axisMonthLabel(months, index)}</text>
              </g>
            );
          })}
          <path d={line} fill="none" stroke={theme.palette.secondary.main} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          {balancePoints.map((point) => (
            <g key={point.month.monthYear}>
              <circle cx={point.x} cy={point.y} r="5" fill={tooltip?.month.monthYear === point.month.monthYear ? theme.palette.text.primary : theme.palette.secondary.main} />
              <circle
                cx={point.x}
                cy={point.y}
                r="18"
                fill="transparent"
                onMouseEnter={() => setTooltip(point)}
                onMouseMove={() => setTooltip(point)}
                onMouseLeave={() => setTooltip(null)}
              />
            </g>
          ))}
          {tooltip && (
            <g pointerEvents="none">
              <rect
                x={tooltipX}
                y={tooltipY}
                width={tooltipWidth}
                height={tooltipHeight}
                rx="8"
                fill="#0f1117"
                stroke="rgba(255,255,255,0.18)"
              />
              <text x={tooltipX + 12} y={tooltipY + 22} fontSize="13" fontWeight="800" fill="#f7f8fc">
                {tooltip.month.monthLabel}
              </text>
              <text x={tooltipX + 12} y={tooltipY + 44} fontSize="13" fontWeight="900" fill="#8ea0ff">
                Balance {nullableCurrency(tooltip.value)}
              </text>
              <text x={tooltipX + 12} y={tooltipY + 65} fontSize="12" fill={tooltip.month.net >= 0 ? "#29cc7a" : "#ff875c"}>
                Net {signedCurrency(tooltip.month.net)}
              </text>
            </g>
          )}
          <text x={left + plotWidth / 2} y={height - 5} textAnchor="middle" fontSize="13" fontWeight="700" fill="#b5bbcb">Month</text>
        </Box>
      )}
    </Paper>
  );
}

