import { BaseRepository } from "./BaseRepository";
import { FinanceTransaction, FinanceTransactionType, money, monthFromDate } from "../types/finance.types";
import { SupabaseClient } from "@supabase/supabase-js";

interface TransactionRow {
  id: string;
  user_id: string;
  date: string;
  month_year: string;
  description: string;
  amount: string | number;
  currency: string;
  category_id: string | null;
  type: FinanceTransactionType;
  merchant_name: string | null;
  source: string;
  is_recurring: boolean;
  tags: string[] | null;
  original_description: string | null;
  created_at: string;
  updated_at: string;
  categories?: {
    id: string;
    name: string;
  } | null;
}

export interface TransactionFilters {
  month?: string;
  type?: FinanceTransactionType;
}

export interface CreateTransactionData {
  date: string;
  monthYear?: string;
  description: string;
  amount: number;
  currency?: string;
  categoryId?: string | null;
  type?: FinanceTransactionType;
  merchantName?: string | null;
  source?: string;
  isRecurring?: boolean;
  tags?: string[];
  originalDescription?: string | null;
}

export type UpdateTransactionData = Partial<CreateTransactionData>;

function toTransaction(row: TransactionRow): FinanceTransaction {
  const categoryName = row.categories?.name ?? "Uncategorized";
  return {
    id: row.id,
    userId: row.user_id,
    date: row.date,
    monthYear: row.month_year,
    description: row.description,
    amount: money(row.amount),
    currency: row.currency,
    categoryId: row.category_id,
    category: categoryName,
    categoryPath: row.categories ? [{ id: row.categories.id, name: row.categories.name }] : [],
    type: row.type,
    merchantName: row.merchant_name,
    source: row.source,
    isRecurring: row.is_recurring,
    tags: row.tags ?? [],
    originalDescription: row.original_description,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class TransactionRepository extends BaseRepository {
  constructor(db: SupabaseClient) {
    super("transactions", db);
  }

  async listByUser(userId: string, filters: TransactionFilters = {}): Promise<FinanceTransaction[]> {
    let query = this.table()
      .select("*, categories(id, name)")
      .eq("user_id", userId)
      .order("date", { ascending: false })
      .order("created_at", { ascending: false });

    if (filters.month) {
      query = query.eq("month_year", filters.month);
    }
    if (filters.type === "expense") query = query.in("type", ["expense", "expense_refund"]);
    else if (filters.type) query = query.eq("type", filters.type);

    const rows = await this.execute<TransactionRow[]>("list transactions", query);
    return (rows ?? []).map(toTransaction);
  }

  async listByYear(userId: string, year: number): Promise<FinanceTransaction[]> {
    const from = `${year}-01`;
    const to = `${year}-12`;
    const rows = await this.execute<TransactionRow[]>(
      "list yearly transactions",
      this.table()
        .select("*, categories(id, name)")
        .eq("user_id", userId)
        .gte("month_year", from)
        .lte("month_year", to)
        .order("month_year", { ascending: true })
        .order("date", { ascending: true }),
    );

    return (rows ?? []).map(toTransaction);
  }

  async listByDateRange(userId: string, from: string, to: string): Promise<FinanceTransaction[]> {
    const pageSize = 500;
    const transactions: FinanceTransaction[] = [];
    for (let offset = 0; ; offset += pageSize) {
      const rows = await this.execute<TransactionRow[]>(
        "list transactions by date range",
        this.table()
          .select("*, categories(id, name)")
          .eq("user_id", userId)
          .gte("date", from)
          .lte("date", to)
          .order("date", { ascending: true })
          .order("created_at", { ascending: true })
          .order("id", { ascending: true })
          .range(offset, offset + pageSize - 1),
      );
      for (const row of rows ?? []) transactions.push(toTransaction(row));
      if (!rows || rows.length < pageSize) return transactions;
    }
  }

  async listByMonths(userId: string, months: string[]): Promise<FinanceTransaction[]> {
    if (months.length === 0) return [];

    const rows = await this.execute<TransactionRow[]>(
      "list transactions by months",
      this.table()
        .select("*, categories(id, name)")
        .eq("user_id", userId)
        .in("month_year", months)
        .order("month_year", { ascending: true })
        .order("date", { ascending: true }),
    );

    return (rows ?? []).map(toTransaction);
  }

  async create(userId: string, data: CreateTransactionData): Promise<FinanceTransaction> {
    const row = await this.execute<TransactionRow>(
      "create transaction",
      this.table()
        .insert({
          user_id: userId,
          date: data.date,
          month_year: data.monthYear ?? monthFromDate(data.date),
          description: data.description,
          amount: data.amount,
          currency: data.currency ?? "CAD",
          category_id: data.categoryId ?? null,
          type: data.type ?? "expense",
          merchant_name: data.merchantName ?? null,
          source: data.source ?? "manual",
          is_recurring: data.isRecurring ?? false,
          tags: data.tags ?? [],
          original_description: data.originalDescription ?? null,
        })
        .select("*, categories(id, name)")
        .single(),
    );

    return toTransaction(row);
  }

  async findById(userId: string, id: string): Promise<FinanceTransaction | null> {
    const row = await this.execute<TransactionRow | null>("find transaction", this.table()
      .select("*, categories(id, name)").eq("user_id", userId).eq("id", id).maybeSingle());
    return row ? toTransaction(row) : null;
  }

  async update(userId: string, id: string, patch: UpdateTransactionData): Promise<FinanceTransaction> {
    const data: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.date !== undefined) data.date = patch.date;
    if (patch.monthYear !== undefined) data.month_year = patch.monthYear;
    if (patch.description !== undefined) data.description = patch.description;
    if (patch.amount !== undefined) data.amount = patch.amount;
    if (patch.currency !== undefined) data.currency = patch.currency;
    if (patch.categoryId !== undefined) data.category_id = patch.categoryId;
    if (patch.type !== undefined) data.type = patch.type;
    if (patch.merchantName !== undefined) data.merchant_name = patch.merchantName;
    if (patch.source !== undefined) data.source = patch.source;
    if (patch.isRecurring !== undefined) data.is_recurring = patch.isRecurring;
    if (patch.tags !== undefined) data.tags = patch.tags;
    if (patch.originalDescription !== undefined) data.original_description = patch.originalDescription;

    const row = await this.execute<TransactionRow>(
      "update transaction",
      this.table()
        .update(data)
        .eq("user_id", userId)
        .eq("id", id)
        .select("*, categories(id, name)")
        .single(),
    );

    return toTransaction(row);
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.executeEmpty(
      "delete transaction",
      this.table()
        .delete()
        .eq("user_id", userId)
        .eq("id", id),
    );
  }
}
