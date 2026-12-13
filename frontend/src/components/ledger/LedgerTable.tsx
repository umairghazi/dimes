import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  IconButton,
  MenuItem,
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import SellIcon from "@mui/icons-material/Sell";
import { FinanceCategory } from "@/api/finance.api";
import { Expense, TransactionType } from "@/types/expense.types";
import { categoryLabel } from "@/components/finance/categoryLabels";

type LedgerKind = "expense" | "income";

interface DraftRow {
  date: string;
  description: string;
  amount: string;
  categoryId: string;
}

interface LedgerTableProps {
  title: string;
  kind: LedgerKind;
  rows: Expense[];
  categories: FinanceCategory[];
  defaultDate: string;
  isSaving?: boolean;
  onCreate: (draft: { date: string; description: string; amount: number; categoryId?: string | null; type: TransactionType }) => Promise<Expense>;
  onUpdate: (id: string, patch: Partial<Expense> & { categoryId?: string | null }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

interface ParsedPasteRow {
  type: TransactionType;
  date: string;
  description: string;
  amount: number;
  categoryId?: string | null;
}

const blankDraft = (date: string): DraftRow => ({
  date,
  description: "",
  amount: "",
  categoryId: "",
});

function toInputDate(value: string): string {
  return value.slice(0, 10);
}

function money(value: number): string {
  return value.toFixed(2);
}

function normalizeCategoryName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function parseAmount(value: string): number | null {
  const clean = value.replace(/[$,\s]/g, "").replace(/^\((.*)\)$/, "-$1");
  const amount = Number(clean);
  return clean !== "" && Number.isFinite(amount) && amount !== 0 ? amount : null;
}

function parseDate(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;

  const withoutOrdinal = trimmed.replace(/(\d+)(st|nd|rd|th)/gi, "$1");
  const parsed = new Date(withoutOrdinal);
  if (Number.isNaN(parsed.getTime())) return null;

  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const day = String(parsed.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parsePastedRows(text: string, kind: LedgerKind, categories: FinanceCategory[]): ParsedPasteRow[] {
  const categoryByName = new Map(
    categories.flatMap((c) => [
      [normalizeCategoryName(c.name), c.id],
      [normalizeCategoryName(categoryLabel(c)), c.id],
    ]),
  );
  const parsedRows: ParsedPasteRow[] = [];

  text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split("\t").map((cell) => cell.trim()))
    .forEach((cells) => {
      const [dateRaw, secondRaw, thirdRaw, fourthRaw] = cells;
      const date = parseDate(dateRaw ?? "");
      const amount = parseAmount(kind === "expense" ? thirdRaw ?? "" : secondRaw ?? "");
      const description = kind === "expense" ? secondRaw : thirdRaw;
      const category = fourthRaw ?? "";

      if (!date || amount === null || !description?.trim()) return;
      if (kind === "income" && amount < 0) return;

      parsedRows.push({
        date,
        description: description.trim(),
        amount: Math.abs(amount),
        type: kind === "expense" && amount < 0 ? "expense_refund" : kind,
        categoryId: categoryByName.get(normalizeCategoryName(category)) ?? null,
      });
    });

  return parsedRows;
}

export function LedgerTable({
  title,
  kind,
  rows,
  categories,
  defaultDate,
  isSaving = false,
  onCreate,
  onUpdate,
  onDelete,
}: LedgerTableProps) {
  const [editing, setEditing] = useState<Record<string, Partial<DraftRow>>>({});
  const [draft, setDraft] = useState<DraftRow>(() => blankDraft(defaultDate));
  const [savingId, setSavingId] = useState<string | null>(null);
  const [pasteCount, setPasteCount] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const batchSize = 50;
  const [windowEnd, setWindowEnd] = useState(batchSize);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const createdRowRef = useRef<HTMLTableRowElement>(null);
  const createdIndex = createdId ? rows.findIndex((row) => row.id === createdId) : -1;
  const end = Math.min(rows.length, createdIndex >= 0 ? Math.ceil((createdIndex + 1) / batchSize) * batchSize : windowEnd);
  const start = Math.max(0, end - 2 * batchSize);
  const hasMore = end < rows.length;

  useEffect(() => {
    if (createdIndex < 0) return;
    createdRowRef.current?.scrollIntoView({ block: "center" });
    setWindowEnd(Math.ceil((createdIndex + 1) / batchSize) * batchSize);
    setCreatedId(null);
  }, [createdIndex, batchSize]);

  useEffect(() => {
    if (!hasMore || !moreRef.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        observer.disconnect();
        setWindowEnd(end + batchSize);
        if (end >= 2 * batchSize && scrollRef.current) scrollRef.current.scrollTop = 0;
      }
    }, { root: scrollRef.current, rootMargin: "0px 0px 120px 0px" });
    observer.observe(moreRef.current);
    return () => observer.disconnect();
  }, [hasMore, end, batchSize]);
  const [bulkCategoryId, setBulkCategoryId] = useState("");
  const [draftType, setDraftType] = useState<TransactionType>(kind);

  const options = useMemo(
    () => categories.filter((c) => (c.type ?? "expense") === kind),
    [categories, kind],
  );
  const activeOptions = useMemo(() => options.filter((category) => !category.isArchived), [options]);
  const selectedCount = selectedIds.size;
  const allVisibleSelected = rows.length > 0 && rows.every((row) => selectedIds.has(row.id));

  const toggleAll = (checked: boolean) => {
    setSelectedIds(checked ? new Set(rows.map((row) => row.id)) : new Set());
  };

  const toggleRow = (id: string, checked: boolean) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const deleteRows = async (ids: string[]) => {
    setDeleteError("");
    setDeleting(true);
    const succeeded = new Set<string>();
    try {
      for (const id of ids) {
        try { await onDelete(id); succeeded.add(id); } catch { /* Leave failed rows available to retry. */ }
      }
      setSelectedIds((current) => new Set([...current].filter((id) => !succeeded.has(id))));
      const failed = ids.length - succeeded.size;
      if (failed) setDeleteError(`Deleted ${succeeded.size} of ${ids.length}. Could not delete ${failed}. Try again.`);
    } finally {
      setDeleting(false);
    }
  };

  const bulkDelete = async () => {
    const ids = [...selectedIds];
    if (!ids.length || !window.confirm(`Permanently delete ${ids.length} selected transactions?`)) return;
    await deleteRows(ids);
  };

  const bulkApplyCategory = async () => {
    const ids = [...selectedIds];
    for (const id of ids) {
      await onUpdate(id, { categoryId: bulkCategoryId || null });
    }
    setBulkCategoryId("");
    setSelectedIds(new Set());
  };

  const displayValue = (row: Expense, field: keyof DraftRow): string => {
    const edited = editing[row.id]?.[field];
    if (edited !== undefined) return edited;
    if (field === "date") return toInputDate(row.date);
    if (field === "amount") return money(row.amount);
    if (field === "categoryId") return row.categoryId ?? "";
    return row.description;
  };

  const setCell = (id: string, field: keyof DraftRow, value: string) => {
    setEditing((current) => ({
      ...current,
      [id]: { ...current[id], [field]: value },
    }));
  };

  const commitCell = async (row: Expense, field: keyof DraftRow) => {
    const next = editing[row.id]?.[field];
    if (next === undefined) return;

    const patch: Partial<Expense> & { categoryId?: string | null } = {};
    if (field === "date" && next !== toInputDate(row.date)) patch.date = next;
    if (field === "description" && next.trim() && next.trim() !== row.description) patch.description = next.trim();
    if (field === "amount") {
      const amount = Number(next);
      if (!Number.isFinite(amount) || amount <= 0) return;
      if (amount !== row.amount) patch.amount = amount;
    }
    if (field === "categoryId" && next !== (row.categoryId ?? "")) patch.categoryId = next || null;

    setEditing((current) => {
      const rowEdit = { ...current[row.id] };
      delete rowEdit[field];
      return { ...current, [row.id]: rowEdit };
    });

    if (Object.keys(patch).length === 0) return;
    setSavingId(row.id);
    try {
      await onUpdate(row.id, patch);
    } finally {
      setSavingId(null);
    }
  };

  const handleKeyDown = async (
    event: React.KeyboardEvent<HTMLElement>,
    row: Expense,
    field: keyof DraftRow,
  ) => {
    if (event.key === "Enter") {
      event.preventDefault();
      await commitCell(row, field);
      const nextRow = event.currentTarget.closest("tr")?.nextElementSibling as HTMLTableRowElement | null;
      const nextInput = nextRow?.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
        `[data-ledger-field="${field}"]`,
      );
      nextInput?.focus();
    }
    if (event.key === "Escape") {
      setEditing((current) => {
        const rowEdit = { ...current[row.id] };
        delete rowEdit[field];
        return { ...current, [row.id]: rowEdit };
      });
    }
  };

  const addDraft = async () => {
    const amount = Number(draft.amount);
    if (!draft.date || !draft.description.trim() || !Number.isFinite(amount) || amount <= 0) return;
    const created = await onCreate({
      date: draft.date,
      description: draft.description.trim(),
      amount,
      categoryId: draft.categoryId || null,
      type: draftType,
    });
    setCreatedId(created.id);
    setDraft(blankDraft(draft.date));
  };

  const handlePaste = async (event: React.ClipboardEvent<HTMLElement>) => {
    const text = event.clipboardData.getData("text/plain");
    if (!text.includes("\t") && !text.includes("\n")) return;

    const parsed = parsePastedRows(text, kind, activeOptions);
    if (parsed.length === 0) return;

    event.preventDefault();
    for (const row of parsed) {
      await onCreate(row);
    }
    setPasteCount(parsed.length);
    setDraft(blankDraft(parsed[parsed.length - 1]?.date ?? draft.date));
  };

  const maybeAddOnEnter = async (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    await addDraft();
  };

  return (
    <Paper
      variant="outlined"
      sx={{
        overflow: "hidden",
        borderRadius: 1,
        borderColor: "divider",
        bgcolor: "background.paper",
        boxShadow: "0 20px 52px rgba(0,0,0,0.28)",
      }}
    >
      <Box aria-busy={isSaving} sx={{ px: 1.5, py: 1.25, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1.5, borderBottom: "1px solid", borderColor: "divider", bgcolor: "background.default" }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 900, color: kind === "expense" ? "primary.main" : "success.main" }}>
            {title}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {kind === "expense" ? "Date, description, amount, category" : "Date, amount, description, category"}
          </Typography>
        </Box>
        {isSaving ? (
          <Box role="status" sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <CircularProgress size={14} />
            <Typography variant="caption">Saving...</Typography>
          </Box>
        ) : selectedCount > 0 ? (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
            <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>
              {selectedCount} selected
            </Typography>
            <Select
              size="small"
              value={bulkCategoryId}
              displayEmpty
              onChange={(e) => setBulkCategoryId(e.target.value)}
              sx={{ minWidth: 150, height: 30 }}
            >
              <MenuItem value="">Uncategorized</MenuItem>
              {activeOptions.map((category) => (
                <MenuItem key={category.id} value={category.id}>
                  {categoryLabel(category)}
                </MenuItem>
              ))}
            </Select>
            <Tooltip title="Apply category">
              <span>
                <IconButton size="small" color="primary" onClick={() => void bulkApplyCategory()}>
                  <SellIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
            <Button size="small" color="error" disabled={deleting} onClick={() => void bulkDelete()}>
              Delete
            </Button>
          </Box>
        ) : (
          <Typography variant="caption" color="text.secondary">
            {pasteCount ? `${pasteCount} pasted` : `${rows.length} rows`}
          </Typography>
        )}
      </Box>

      {deleteError && <Alert severity="error" onClose={() => setDeleteError("")}>{deleteError}</Alert>}
      {start > 0 && <Button size="small" onClick={() => {
        setWindowEnd(Math.max(2 * batchSize, end - batchSize));
        if (scrollRef.current) scrollRef.current.scrollTop = 0;
      }}>Show earlier transactions</Button>}
      <Box component="fieldset" disabled={isSaving || deleting} sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
      <TableContainer ref={scrollRef} sx={{ maxHeight: "calc(100vh - 218px)", overflowX: "auto" }}>
        <Table
          stickyHeader
          size="small"
          sx={{
            tableLayout: "fixed",
            minWidth: 730,
            "& .MuiTableCell-root": {
              borderColor: "rgba(255,255,255,0.065)",
              px: 0.9,
              py: 0.45,
              height: 38,
            },
            "& .MuiTableCell-head": {
              bgcolor: "background.paper",
              color: "text.secondary",
              fontWeight: 900,
              textTransform: "none",
            },
            "& .MuiTableRow-root:hover .MuiTableCell-body": {
              backgroundColor: "rgba(88,101,242,0.12)",
            },
            "& .MuiInputBase-root": {
              fontSize: "0.875rem",
              color: "text.primary",
              fontWeight: 580,
            },
            "& .MuiInputBase-input": {
              py: 0.25,
            },
            "& .MuiInput-underline:before": {
              borderBottomColor: "transparent",
            },
            "& .MuiInput-underline:hover:before": {
              borderBottomColor: "divider",
            },
          }}
        >
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox" sx={{ width: 34 }}>
                <Checkbox
                  size="small"
                  checked={allVisibleSelected}
                  slotProps={{ input: { "aria-label": "Select all transactions in this table for the month" } }}
                  indeterminate={selectedCount > 0 && !allVisibleSelected}
                  onChange={(e) => toggleAll(e.target.checked)}
                />
              </TableCell>
              <TableCell sx={{ width: 150 }}>Date</TableCell>
              {kind === "expense" ? (
                <>
                  <TableCell sx={{ width: 230 }}>Description</TableCell>
                  <TableCell align="right" sx={{ width: 110 }}>Amount</TableCell>
                </>
              ) : (
                <>
                  <TableCell align="right" sx={{ width: 110 }}>Amount</TableCell>
                  <TableCell sx={{ width: 230 }}>Description</TableCell>
                </>
              )}
              <TableCell sx={{ width: 260 }}>Category</TableCell>
              {kind === "expense" && <TableCell sx={{ width: 120 }}>Type</TableCell>}
              <TableCell sx={{ width: 38 }} />
            </TableRow>
          </TableHead>

          <TableBody>
            {rows.slice(start, end).map((row) => (
              <TableRow key={row.id} ref={row.id === createdId ? createdRowRef : undefined} hover sx={{ opacity: savingId === row.id ? 0.55 : 1 }}>
                <TableCell padding="checkbox">
                  <Checkbox
                    size="small"
                    checked={selectedIds.has(row.id)}
                    onChange={(e) => toggleRow(row.id, e.target.checked)}
                  />
                </TableCell>
                <TableCell>
                  <TextField
                    data-ledger-field="date"
                    type="date"
                    size="small"
                    variant="standard"
                    fullWidth
                    value={displayValue(row, "date")}
                    slotProps={{ htmlInput: { style: { minWidth: 126 } } }}
                    onChange={(e) => setCell(row.id, "date", e.target.value)}
                    onBlur={() => void commitCell(row, "date")}
                    onKeyDown={(e) => void handleKeyDown(e, row, "date")}
                  />
                </TableCell>
                {kind === "expense" ? (
                  <>
                    <TableCell>
                      <TextField
                        data-ledger-field="description"
                        size="small"
                        variant="standard"
                        fullWidth
                        value={displayValue(row, "description")}
                        onChange={(e) => setCell(row.id, "description", e.target.value)}
                        onBlur={() => void commitCell(row, "description")}
                        onKeyDown={(e) => void handleKeyDown(e, row, "description")}
                      />
                    </TableCell>
                    <TableCell>
                      <TextField
                        data-ledger-field="amount"
                        type="number"
                        size="small"
                        variant="standard"
                        fullWidth
                        value={displayValue(row, "amount")}
                        slotProps={{ htmlInput: { min: 0, step: "0.01", style: { textAlign: "right" } } }}
                        onChange={(e) => setCell(row.id, "amount", e.target.value)}
                        onBlur={() => void commitCell(row, "amount")}
                        onKeyDown={(e) => void handleKeyDown(e, row, "amount")}
                      />
                    </TableCell>
                  </>
                ) : (
                  <>
                    <TableCell>
                      <TextField
                        data-ledger-field="amount"
                        type="number"
                        size="small"
                        variant="standard"
                        fullWidth
                        value={displayValue(row, "amount")}
                        slotProps={{ htmlInput: { min: 0, step: "0.01", style: { textAlign: "right" } } }}
                        onChange={(e) => setCell(row.id, "amount", e.target.value)}
                        onBlur={() => void commitCell(row, "amount")}
                        onKeyDown={(e) => void handleKeyDown(e, row, "amount")}
                      />
                    </TableCell>
                    <TableCell>
                      <TextField
                        data-ledger-field="description"
                        size="small"
                        variant="standard"
                        fullWidth
                        value={displayValue(row, "description")}
                        onChange={(e) => setCell(row.id, "description", e.target.value)}
                        onBlur={() => void commitCell(row, "description")}
                        onKeyDown={(e) => void handleKeyDown(e, row, "description")}
                      />
                    </TableCell>
                  </>
                )}
                <TableCell>
                  <Select
                    data-ledger-field="categoryId"
                    size="small"
                    variant="standard"
                    fullWidth
                    displayEmpty
                    value={displayValue(row, "categoryId")}
                    onChange={(e) => {
                      setCell(row.id, "categoryId", e.target.value);
                      void onUpdate(row.id, { categoryId: e.target.value || null });
                    }}
                  >
                    <MenuItem value="">Uncategorized</MenuItem>
                    {options.map((category) => (
                      <MenuItem key={category.id} value={category.id} disabled={category.isArchived}>
                        {categoryLabel(category)}{category.isArchived ? " (archived)" : ""}
                      </MenuItem>
                    ))}
                  </Select>
                </TableCell>
                {kind === "expense" && <TableCell>
                  <Select size="small" variant="standard" fullWidth value={row.type}
                    inputProps={{ "aria-label": "Transaction type" }}
                    onChange={(event) => void onUpdate(row.id, { type: event.target.value as TransactionType })}>
                    <MenuItem value="expense">Expense</MenuItem>
                    <MenuItem value="expense_refund">Refund</MenuItem>
                  </Select>
                </TableCell>}
                <TableCell align="center">
                  <Tooltip title="Delete row">
                    <IconButton size="small" aria-label={`Delete ${row.description}`} onClick={() => {
                      if (window.confirm(`Permanently delete "${row.description}"?`)) void deleteRows([row.id]);
                    }}>
                      {savingId === row.id ? <CircularProgress size={16} /> : <DeleteIcon fontSize="small" />}
                    </IconButton>
                  </Tooltip>
                </TableCell>
              </TableRow>
            ))}

            {hasMore && <TableRow>
              <TableCell colSpan={kind === "expense" ? 7 : 6}>
                <Button ref={moreRef} size="small" onClick={() => {
                  setWindowEnd(end + batchSize);
                  if (end >= 2 * batchSize && scrollRef.current) scrollRef.current.scrollTop = 0;
                }}>
                  Show more transactions
                </Button>
              </TableCell>
            </TableRow>}
            <TableRow sx={{
              "& > .MuiTableCell-root": {
                position: "sticky",
                bottom: 0,
                zIndex: 1,
                bgcolor: "background.paper",
                borderTop: "1px solid",
                borderTopColor: "divider",
              },
            }}>
              <TableCell padding="checkbox" />
              <TableCell>
                <TextField
                  type="date"
                  size="small"
                  variant="standard"
                  fullWidth
                  value={draft.date}
                  slotProps={{ htmlInput: { style: { minWidth: 126 } } }}
                  onChange={(e) => setDraft((d) => ({ ...d, date: e.target.value }))}
                  onKeyDown={maybeAddOnEnter}
                  onPaste={handlePaste}
                />
              </TableCell>
              {kind === "expense" ? (
                <>
                  <TableCell>
                    <TextField
                      size="small"
                      variant="standard"
                      fullWidth
                      placeholder="Add description"
                      value={draft.description}
                      onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                      onKeyDown={maybeAddOnEnter}
                      onPaste={handlePaste}
                    />
                  </TableCell>
                  <TableCell>
                    <TextField
                      type="number"
                      size="small"
                      variant="standard"
                      fullWidth
                      placeholder="0.00"
                      value={draft.amount}
                      slotProps={{ htmlInput: { min: 0, step: "0.01", style: { textAlign: "right" } } }}
                      onChange={(e) => setDraft((d) => ({ ...d, amount: e.target.value }))}
                      onKeyDown={maybeAddOnEnter}
                      onPaste={handlePaste}
                    />
                  </TableCell>
                </>
              ) : (
                <>
                  <TableCell>
                    <TextField
                      type="number"
                      size="small"
                      variant="standard"
                      fullWidth
                      placeholder="0.00"
                      value={draft.amount}
                      slotProps={{ htmlInput: { min: 0, step: "0.01", style: { textAlign: "right" } } }}
                      onChange={(e) => setDraft((d) => ({ ...d, amount: e.target.value }))}
                      onKeyDown={maybeAddOnEnter}
                      onPaste={handlePaste}
                    />
                  </TableCell>
                  <TableCell>
                    <TextField
                      size="small"
                      variant="standard"
                      fullWidth
                      placeholder="Add description"
                      value={draft.description}
                      onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                      onKeyDown={maybeAddOnEnter}
                      onPaste={handlePaste}
                    />
                  </TableCell>
                </>
              )}
              <TableCell>
                <Select
                  size="small"
                  variant="standard"
                  fullWidth
                  displayEmpty
                  value={draft.categoryId}
                  onChange={(e) => setDraft((d) => ({ ...d, categoryId: e.target.value }))}
                >
                  <MenuItem value="">Uncategorized</MenuItem>
                  {activeOptions.map((category) => (
                    <MenuItem key={category.id} value={category.id}>
                      {categoryLabel(category)}
                    </MenuItem>
                  ))}
                </Select>
              </TableCell>
              {kind === "expense" && <TableCell>
                <Select size="small" variant="standard" fullWidth value={draftType}
                  inputProps={{ "aria-label": "New transaction type" }}
                  onChange={(event) => setDraftType(event.target.value as TransactionType)}>
                  <MenuItem value="expense">Expense</MenuItem>
                  <MenuItem value="expense_refund">Refund</MenuItem>
                </Select>
              </TableCell>}
              <TableCell align="center">
                <Tooltip title="Add row">
                  <IconButton size="small" color="primary" onClick={() => void addDraft()}>
                    <AddIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </TableContainer>
      </Box>
    </Paper>
  );
}
