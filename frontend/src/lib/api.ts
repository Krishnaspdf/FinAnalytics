import type { User } from "firebase/auth";

const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

export type Transaction = {
  id: number;
  transaction_date: string;
  description: string;
  amount_paise: number;
  direction: "inflow" | "outflow";
  category: string;
};

export type MonthlySummary = {
  month: string;
  currency: "INR";
  inflow_paise: number;
  outflow_paise: number;
  net_paise: number;
  category_totals: { category: string; amount_paise: number }[];
};

export type TransactionDraft = {
  transaction_date: string;
  description: string;
  amount_rupees: string;
  direction: "inflow" | "outflow";
  category: string;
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
  return response.json() as Promise<T>;
}

export const getSummary = (user: User, month: string) =>
  request<MonthlySummary>(user, `/summary?month=${month}`);

export const getTransactions = (user: User, month: string) =>
  request<Transaction[]>(user, `/transactions?month=${month}`);

export const createTransaction = (user: User, draft: TransactionDraft) =>
  request<Transaction>(user, "/transactions", {
    method: "POST",
    body: JSON.stringify(draft),
  });
