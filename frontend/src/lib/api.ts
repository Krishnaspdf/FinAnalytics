import type { User } from "firebase/auth";

const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

export type Transaction = {
  id: number;
  transaction_date: string;
  description: string;
  amount_paise: number;
  direction: "inflow" | "outflow";
  category: string;
};

export type ActivityFlag = {
  transaction_id: number;
  transaction_date: string;
  description: string;
  amount_paise: number;
  direction: "inflow" | "outflow";
  category: string;
  history_samples: number;
  reasons: { code: string; text: string }[];
};

export type MonthlySummary = {
  month: string;
  currency: "INR";
  inflow_paise: number;
  outflow_paise: number;
  net_paise: number;
  category_totals: { category: string; amount_paise: number }[];
};

export type TrendMonth = {
  month: string;
  inflow_paise: number;
  outflow_paise: number;
  net_paise: number;
  categories: Record<string, number>;
};

export const getTrends = (user: User, month: string, months: 3 | 6 | 12) =>
  request<{ previous: TrendMonth; months: TrendMonth[] }>(user, `/trends?month=${month}&months=${months}`);

export type TransactionDraft = {
  transaction_date: string;
  description: string;
  amount_rupees: string;
  direction: "inflow" | "outflow";
  category: string;
  remember_category?: boolean;
};

async function request<T>(user: User, path: string, init?: RequestInit): Promise<T> {
  const token = await user.getIdToken();
  const response = await fetch(`${baseUrl}/api/v1${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...init?.headers,
    },
    cache: "no-store",
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.detail ?? `Request failed (${response.status})`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export type CategorySuggestion = { id: number; description: string; date: string; category: string; suggestion: string | null; reason: string | null };
export type CategoryRule = { id: number; payee: string; category: string };
export const getCategoryReview = (user: User, scope: "uncategorized" | "all", offset: number) =>
  request<{ items: CategorySuggestion[]; total: number; categories: string[] }>(user, `/categorization/review?scope=${scope}&offset=${offset}`);
export const assignCategories = (user: User, assignments: { id: number; category: string }[], remember: boolean) =>
  request<{ updated: number; rules_saved: number }>(user, "/categorization/assign", { method: "POST", body: JSON.stringify({ assignments, remember }) });
export const getCategoryRules = (user: User) => request<CategoryRule[]>(user, "/categorization/rules");
export const deleteCategoryRule = (user: User, id: number) => request<void>(user, `/categorization/rules/${id}`, { method: "DELETE" });

export const getSummary = (user: User, month: string) =>
  request<MonthlySummary>(user, `/summary?month=${month}`);

export const getTransactions = (user: User, month: string) =>
  request<Transaction[]>(user, `/transactions?month=${month}`);

export type LedgerQuery = {
  search: string;
  category: string;
  direction: "" | "inflow" | "outflow";
  date_from: string;
  date_to: string;
  sort: "date" | "amount" | "payee";
  order: "asc" | "desc";
  offset: number;
};

export const getLedger = (user: User, query: LedgerQuery) => {
  const params = new URLSearchParams(Object.entries(query).filter(([, value]) => value !== "").map(([key, value]) => [key, String(value)]));
  return request<{ items: Transaction[]; total: number; categories: string[] }>(user, `/ledger?${params}`);
};

export const getActivityReview = (user: User, month: string) =>
  request<{ flags: ActivityFlag[]; preferences: { payee: string; preference: "trusted" | "recurring" }[] }>(user, `/activity-review?month=${month}`);

export const saveActivityFeedback = (user: User, id: number, decision: "expected" | "not_useful", remember_as: "none" | "trusted" | "recurring", payee: string) =>
  request<{ status: string }>(user, `/activity-review/${id}/feedback`, {
    method: "POST",
    body: JSON.stringify({ decision, remember_as, payee }),
  });

export const createTransaction = (user: User, draft: TransactionDraft) =>
  request<Transaction>(user, "/transactions", {
    method: "POST",
    body: JSON.stringify(draft),
  });

export const updateTransaction = (user: User, id: number, draft: TransactionDraft) =>
  request<Transaction>(user, `/transactions/${id}`, {
    method: "PUT",
    body: JSON.stringify(draft),
  });

export const deleteTransaction = async (user: User, id: number) => {
  const token = await user.getIdToken();
  const response = await fetch(`${baseUrl}/api/v1/transactions/${id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.detail ?? `Request failed (${response.status})`);
  }
};

export type ImportPreview = {
  preview_id: string;
  filename: string;
  format: "csv" | "xlsx" | "xls" | "pdf";
  columns: string[];
  sample_rows: string[][];
  total_rows: number;
  expires_in_seconds: number;
};

export type ImportMapping = {
  date_index: number;
  description_index: number;
  amount_index: number | null;
  debit_index: number | null;
  credit_index: number | null;
  direction_index: number | null;
  category_index: number | null;
  default_direction: "inflow" | "outflow";
};

export type ImportResult = {
  imported: number;
  duplicates_skipped: number;
  invalid_rows: { row: number; reason: string }[];
  message: string;
};

async function importRequest<T>(user: User, path: string, init?: RequestInit): Promise<T> {
  const token = await user.getIdToken();
  const response = await fetch(`${baseUrl}/api/v1/imports${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...init?.headers },
    cache: "no-store",
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = body?.detail;
    const message = typeof detail === "string" ? detail : detail?.message ?? `Import failed (${response.status})`;
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const previewStatement = (user: User, file: File) => {
  const form = new FormData();
  form.append("file", file);
  return importRequest<ImportPreview>(user, "/preview", { method: "POST", body: form });
};

export const previewStatementCategories = (user: User, previewId: string, mapping: ImportMapping) =>
  importRequest<{ category: string; reason: string }[]>(user, `/preview/${previewId}/categories`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(mapping),
  });

export const confirmStatement = (user: User, previewId: string, mapping: ImportMapping, include_duplicates: boolean, auto_categorize: boolean) =>
  importRequest<ImportResult>(user, `/preview/${previewId}/confirm`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mapping, include_duplicates, auto_categorize }),
  });

export const discardStatementPreview = (user: User, previewId: string) =>
  importRequest<void>(user, `/preview/${previewId}`, { method: "DELETE" });
