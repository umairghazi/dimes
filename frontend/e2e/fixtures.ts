import { Page } from "@playwright/test";

export interface MockTransaction {
  id: string;
  userId: string;
  date: string;
  monthYear: string;
  description: string;
  amount: number;
  currency: string;
  category: string;
  categoryId: string | null;
  categoryPath: Array<{ id: string; name: string }>;
  type: "expense" | "income" | "expense_refund";
  source: string;
  isRecurring: boolean;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

const user = {
  id: "user-1",
  aud: "authenticated",
  role: "authenticated",
  email: "tester@dimes.test",
  app_metadata: { provider: "email", providers: ["email"] },
  user_metadata: {},
  created_at: "2026-01-01T00:00:00.000Z",
};

const session = {
  access_token: "e2e-access-token",
  token_type: "bearer",
  expires_in: 3600,
  expires_at: 4_102_444_800,
  refresh_token: "e2e-refresh-token",
  user,
};

export async function mockSupabase(page: Page) {
  await page.route("https://test.supabase.co/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/auth/v1/token")) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(session) });
      return;
    }
    if (url.pathname.endsWith("/auth/v1/user")) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(user) });
      return;
    }
    if (url.pathname.endsWith("/auth/v1/logout")) {
      await route.fulfill({ status: 204, body: "" });
      return;
    }
    await route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
  });
}

export async function mockFinanceApi(page: Page) {
  const categories = [
    { id: "groceries", userId: "user-1", parentId: null, parentName: null, name: "Groceries", type: "expense", isFixed: false, sortOrder: 0, isArchived: false, depth: 0, path: [{ id: "groceries", name: "Groceries" }], hasChildren: false },
    { id: "paycheck", userId: "user-1", parentId: null, parentName: null, name: "Paycheck", type: "income", isFixed: false, sortOrder: 0, isArchived: false, depth: 0, path: [{ id: "paycheck", name: "Paycheck" }], hasChildren: false },
  ];
  const transactions: MockTransaction[] = [
    transaction({ id: "expense-1", description: "Costco", amount: 57.13, category: "Groceries", categoryId: "groceries", categoryPath: [{ id: "groceries", name: "Groceries" }], type: "expense" }),
    transaction({ id: "income-1", description: "Salary", amount: 4869.43, category: "Paycheck", categoryId: "paycheck", categoryPath: [{ id: "paycheck", name: "Paycheck" }], type: "income" }),
  ];

  await page.route("http://api.dimes.test/finance/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

    if (path === "/finance/categories" && request.method() === "GET") return json(categories);
    if (path === "/finance/plans" && request.method() === "GET") return json([]);
    if (path === "/finance/balance" && request.method() === "GET") return json(null);

    if (path === "/finance/transactions" && request.method() === "GET") {
      const type = url.searchParams.get("type");
      const rows = type === "income"
        ? transactions.filter((row) => row.type === "income")
        : type === "expense"
          ? transactions.filter((row) => row.type !== "income")
          : transactions;
      return json({ data: rows, total: rows.length });
    }

    if (path === "/finance/transactions" && request.method() === "POST") {
      const input = request.postDataJSON();
      const created = transaction({ ...input, id: `created-${transactions.length + 1}`, category: input.categoryId === "groceries" ? "Groceries" : "Uncategorized", categoryPath: input.categoryId === "groceries" ? [{ id: "groceries", name: "Groceries" }] : [] });
      transactions.push(created);
      return json(created, 201);
    }

    if (path === "/finance/transactions/import" && request.method() === "POST") {
      const rows = request.postDataJSON().rows;
      return json({ transactions: rows.map((row: object, index: number) => transaction({ ...row, id: `import-${index}` })), createdParents: 1, createdCategories: 1, skippedDuplicates: 0, processedRows: rows.length });
    }

    return json({ error: `Unhandled ${request.method()} ${path}` }, 404);
  });
}

export async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email address").fill("tester@dimes.test");
  await page.getByLabel("Password").fill("correct-horse-battery-staple");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("heading", { name: "September 2026", level: 1 }).waitFor();
}

function transaction(overrides: Partial<MockTransaction>): MockTransaction {
  return {
    id: "transaction-1", userId: "user-1", date: "2026-09-01", monthYear: "2026-09",
    description: "Transaction", amount: 10, currency: "CAD", category: "Uncategorized",
    categoryId: null, categoryPath: [], type: "expense", source: "manual", isRecurring: false,
    tags: [], createdAt: "2026-09-01T00:00:00.000Z", updatedAt: "2026-09-01T00:00:00.000Z",
    ...overrides,
  };
}
