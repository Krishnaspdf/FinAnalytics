"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  LayoutGrid, ArrowLeftRight, Sparkles, Upload, Lightbulb, LogOut,
  TrendingUp, TrendingDown, Wallet, Plus, Search, AlertTriangle, ArrowUpRight, ArrowDownRight,
} from "lucide-react";

import {
  createTransaction, deleteTransaction, getActivityReview, getLedger, getSummary,
  saveActivityFeedback, updateTransaction,
  type ActivityFlag, type LedgerQuery, type MonthlySummary, type Transaction,
} from "@/lib/api";
import { currentUser, logout, type User } from "@/lib/auth";
import { StatementImport } from "@/components/StatementImport";
import { MonthlyTrends } from "@/components/MonthlyTrends";
import { CategoryReview } from "@/components/CategoryReview";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Select, Label } from "@/components/ui/Input";
import { cn } from "@/lib/cn";

const localDateString = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};
const currentMonth = () => localDateString().slice(0, 7);
const categories = ["Food", "Transport", "Housing", "Shopping", "Health", "Salary", "Family", "Other", "Uncategorized"];
const initialLedgerQuery: LedgerQuery = { search: "", category: "", direction: "", date_from: "", date_to: "", sort: "date", order: "desc", offset: 0 };
const formatMoney = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(paise / 100);
const formatMoneyNoSymbol = (paise: number) =>
  new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(paise / 100);

export function FinAnalyticsApp() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [month, setMonth] = useState(currentMonth());
  const [summary, setSummary] = useState<MonthlySummary | null>(null);
  const [ledgerQuery, setLedgerQuery] = useState<LedgerQuery>(initialLedgerQuery);
  const [ledger, setLedger] = useState<{ items: Transaction[]; total: number; categories: string[] }>({ items: [], total: 0, categories: [] });
  const [ledgerVersion, setLedgerVersion] = useState(0);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [ledgerError, setLedgerError] = useState("");
  const [loadingData, setLoadingData] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [transactionActionId, setTransactionActionId] = useState<number | null>(null);
  const [activityFlags, setActivityFlags] = useState<ActivityFlag[]>([]);
  const [activeSection, setActiveSection] = useState("overview");
  const refreshSequence = useRef(0);

  const refresh = useCallback(async (activeUser: User, selectedMonth: string) => {
    const sequence = ++refreshSequence.current;
    setLoadingData(true);
    setError("");
    try {
      const [nextSummary, review] = await Promise.all([
        getSummary(activeUser, selectedMonth),
        getActivityReview(activeUser, selectedMonth),
      ]);
      if (sequence !== refreshSequence.current) return;
      setSummary(nextSummary);
      setActivityFlags(review.flags);
      setLedgerVersion((v) => v + 1);
    } catch (cause) {
      if (sequence !== refreshSequence.current) return;
      setError(cause instanceof Error ? cause.message : "Could not load your transactions.");
    } finally {
      if (sequence === refreshSequence.current) setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    currentUser()
      .then((me) => {
        if (cancelled) return;
        if (!me) { router.replace("/login"); return; }
        setUser(me);
        setAuthReady(true);
      })
      .catch(() => { if (!cancelled) router.replace("/login"); });
    return () => { cancelled = true; };
  }, [router]);

  async function signOutAndLeave() {
    await logout().catch(() => undefined);
    router.replace("/");
  }

  useEffect(() => {
    const sync = () => setActiveSection(window.location.hash.slice(1) || "overview");
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    queueMicrotask(() => { if (!cancelled) void refresh(user, month); });
    return () => { cancelled = true; };
  }, [user, month, refresh]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLedgerLoading(true);
      setLedgerError("");
      try {
        const result = await getLedger(user, ledgerQuery);
        if (!cancelled) setLedger(result);
      } catch (cause) {
        if (!cancelled) setLedgerError(cause instanceof Error ? cause.message : "Could not load the ledger.");
      } finally {
        if (!cancelled) setLedgerLoading(false);
      }
    }, 250);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [user, ledgerQuery, ledgerVersion]);

  function updateLedgerQuery(changes: Partial<LedgerQuery>) {
    setLedgerQuery((p) => ({ ...p, ...changes, offset: changes.offset ?? 0 }));
    setEditingTransaction(null);
  }

  const monthLabel = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(new Date(y, m - 1, 1));
  }, [month]);

  async function submitActivityFeedback(flag: ActivityFlag, decision: "expected" | "not_useful", rememberAs: "none" | "trusted" | "recurring" = "none") {
    if (!user) return;
    setTransactionActionId(flag.transaction_id);
    setError("");
    try {
      await saveActivityFeedback(user, flag.transaction_id, decision, rememberAs, flag.description);
      await refresh(user, month);
      setNotice(rememberAs === "trusted" ? "Payee saved as trusted." : rememberAs === "recurring" ? "Payee saved as recurring." : decision === "expected" ? "Activity marked as expected." : "Feedback saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save review feedback.");
    } finally {
      setTransactionActionId(null);
    }
  }

  async function handleCreateTransaction(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!user) return;
    const el = e.currentTarget;
    const form = new FormData(el);
    setSaving(true); setError(""); setNotice("");
    try {
      await createTransaction(user, {
        transaction_date: String(form.get("date")),
        description: String(form.get("description")),
        amount_rupees: String(form.get("amount")),
        direction: String(form.get("direction")) as "inflow" | "outflow",
        category: String(form.get("category")),
        remember_category: form.has("remember-category"),
      });
      el.reset();
      setNotice("Transaction added to your ledger.");
      await refresh(user, month);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the transaction.");
    } finally { setSaving(false); }
  }

  async function handleUpdateTransaction(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!user || !editingTransaction) return;
    const form = new FormData(e.currentTarget);
    setTransactionActionId(editingTransaction.id); setError(""); setNotice("");
    try {
      await updateTransaction(user, editingTransaction.id, {
        transaction_date: String(form.get("edit-date")),
        description: String(form.get("edit-description")),
        amount_rupees: String(form.get("edit-amount")),
        direction: String(form.get("edit-direction")) as "inflow" | "outflow",
        category: String(form.get("edit-category")),
        remember_category: form.has("edit-remember-category"),
      });
      setEditingTransaction(null);
      setNotice("Transaction updated.");
      await refresh(user, month);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update the transaction.");
    } finally { setTransactionActionId(null); }
  }

  async function handleDeleteTransaction(t: Transaction) {
    if (!user || !window.confirm(`Delete "${t.description}" from your ledger? This cannot be undone.`)) return;
    setTransactionActionId(t.id); setError(""); setNotice("");
    try {
      await deleteTransaction(user, t.id);
      if (editingTransaction?.id === t.id) setEditingTransaction(null);
      setNotice("Transaction deleted.");
      await refresh(user, month);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete the transaction.");
    } finally { setTransactionActionId(null); }
  }

  if (!authReady) {
    return <main className="grid min-h-screen place-items-center"><p className="text-muted">Loading FinAnalytics…</p></main>;
  }

  if (!user) return null; // redirecting to /login

  const maxCategory = Math.max(1, ...(summary?.category_totals.map((i) => i.amount_paise) ?? []));
  const net = summary?.net_paise ?? 0;

  const navItems = [
    { id: "overview",         label: "Overview",             icon: LayoutGrid },
    { id: "transactions",     label: "Transactions",         icon: ArrowLeftRight },
    { id: "category-review",  label: "Smart categorization", icon: Sparkles },
    { id: "imports",          label: "Import statement",     icon: Upload },
    { id: "insights",         label: "Insights",             icon: Lightbulb, disabled: true },
  ];

  return (
    <div className="min-h-screen md:grid md:grid-cols-[248px_1fr]">
      {/* Sidebar */}
      <aside className="hidden md:flex sticky top-0 h-screen flex-col border-r border-border bg-surface px-4 py-6">
        <div className="flex items-center gap-2 px-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-teal text-black font-bold">₹</div>
          <span className="font-bold tracking-tight">FinAnalytics</span>
        </div>
        <p className="mt-10 mb-3 px-3 text-[10px] font-bold uppercase tracking-widest text-muted">Workspace</p>
        <nav className="grid gap-1">
          {navItems.map(({ id, label, icon: Icon, disabled }) => {
            const active = activeSection === id;
            return (
              <a
                key={id}
                href={disabled ? undefined : `#${id}`}
                aria-disabled={disabled}
                className={cn(
                  "group flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                  disabled ? "text-muted/40 cursor-default" : "text-muted hover:text-ink hover:bg-raised",
                  active && "bg-teal/10 text-teal-glow border border-teal/20",
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
                {disabled && <span className="ml-auto text-[9px] uppercase tracking-wider">Soon</span>}
              </a>
            );
          })}
        </nav>
        <div className="mt-auto border-t border-border pt-4">
          <div className="flex items-center gap-2 px-1">
            <div className="grid h-8 w-8 place-items-center rounded-full bg-teal/15 text-teal-glow text-sm font-bold">
              {user.email?.[0]?.toUpperCase() ?? "U"}
            </div>
            <div className="flex-1 overflow-hidden text-xs text-muted">{user.email}</div>
          </div>
          <button
            onClick={() => void signOutAndLeave()}
            className="mt-3 inline-flex items-center gap-2 pl-2 text-xs text-muted hover:text-ink"
          >
            <LogOut className="h-3 w-3" /> Sign out
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="md:hidden sticky top-0 z-10 flex items-center justify-between border-b border-border bg-surface/95 backdrop-blur px-4 py-3">
        <div className="flex items-center gap-2 font-bold">
          <div className="grid h-7 w-7 place-items-center rounded-lg bg-teal text-black">₹</div>
          FinAnalytics
        </div>
        <button onClick={() => void signOutAndLeave()} className="text-xs text-muted">
          Sign out
        </button>
      </header>

      {/* Main */}
      <main className="px-4 py-6 md:px-10 md:py-10 max-w-[1440px]">
        <div className="flex items-end justify-between gap-4 mb-6" id="overview">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-teal-glow">Personal finance</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">Overview</h1>
          </div>
          <Label className="text-right">Month
            <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-9 w-40" />
          </Label>
        </div>

        {error && <p className="mb-4 rounded-md border border-red/30 bg-red/10 px-3 py-2 text-sm text-red" role="alert">{error}</p>}
        {notice && <p className="mb-4 rounded-md border border-teal/30 bg-teal/10 px-3 py-2 text-sm text-teal-glow" role="status">{notice}</p>}

        <section aria-label={`${monthLabel} account summary`} className="grid gap-3 sm:grid-cols-3 mb-4">
          <SummaryCard label="Money in"      amount={summary?.inflow_paise  ?? 0} icon={TrendingUp}   tone="positive" loading={loadingData} />
          <SummaryCard label="Money out"     amount={summary?.outflow_paise ?? 0} icon={TrendingDown} tone="neutral"  loading={loadingData} />
          <SummaryCard label="Net cash flow" amount={net}                         icon={Wallet}       tone={net >= 0 ? "positive" : "negative"} loading={loadingData} />
        </section>

        <MonthlyTrends user={user} month={month} revision={ledgerVersion} />

        <Card className="mt-4" id="review">
          <div className="flex items-center justify-between mb-5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-teal-glow">Activity check</p>
              <h2 className="mt-1 text-lg font-semibold">Unusual activity review</h2>
            </div>
            <span className="rounded-full border border-border bg-raised px-2.5 py-1 text-[10px] text-muted">
              {activityFlags.length} to review
            </span>
          </div>
          <p className="mb-4 text-xs text-muted">Flags compare activity with your recent history and look for repeated similar payments. These are review prompts, not fraud alerts.</p>
          {activityFlags.length ? (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {activityFlags.map((flag) => (
                <article key={flag.transaction_id} className="rounded-lg border border-border bg-raised p-4">
                  <div className="flex items-start justify-between gap-2">
                    <strong className="text-sm">{flag.description}</strong>
                    <span className={cn("text-sm font-semibold tabular-nums", flag.direction === "inflow" ? "text-teal-glow" : "text-red")}>
                      {flag.direction === "inflow" ? "+" : "−"}{formatMoney(flag.amount_paise)}
                    </span>
                  </div>
                  <p className="my-3 text-xs text-muted min-h-[2.5rem]">
                    {flag.reasons.map((r) => r.text).join(" ")}
                    {flag.history_samples < 5 ? " Limited history is available for this payee; no personal amount baseline was used." : ""}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" disabled={transactionActionId === flag.transaction_id} onClick={() => void submitActivityFeedback(flag, "expected")}>Expected</Button>
                    <Button size="sm" variant="secondary" disabled={transactionActionId === flag.transaction_id} onClick={() => void submitActivityFeedback(flag, "not_useful")}>Not useful</Button>
                    <Button size="sm" variant="ghost"     disabled={transactionActionId === flag.transaction_id} onClick={() => void submitActivityFeedback(flag, "expected", "trusted")}>Trust</Button>
                    <Button size="sm" variant="ghost"     disabled={transactionActionId === flag.transaction_id} onClick={() => void submitActivityFeedback(flag, "expected", "recurring")}>Recurring</Button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState icon={AlertTriangle} title="Nothing unusual to review" body="Large or frequently repeated transactions will appear here." />
          )}
        </Card>

        <section className="mt-4 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
          <Card>
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-teal-glow">Spending breakdown</p>
                <h2 className="mt-1 text-lg font-semibold">By category</h2>
              </div>
              <span className="rounded-full border border-border bg-raised px-2.5 py-1 text-[10px] text-muted">{monthLabel}</span>
            </div>
            {summary?.category_totals.length ? (
              <div className="grid gap-4">
                {summary.category_totals.map((item) => (
                  <div key={item.category}>
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <span>{item.category}</span>
                      <strong className="tabular-nums">{formatMoney(item.amount_paise)}</strong>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded bg-selected" role="img" aria-label={`${item.category}: ${formatMoney(item.amount_paise)}`}>
                      <div
                        style={{ width: `${Math.max(3, (item.amount_paise / maxCategory) * 100)}%` }}
                        className="h-full bg-gradient-to-r from-teal-dim to-teal-glow transition-[width] duration-500"
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : <EmptyState icon={Wallet} title="Your spending will show here" body="Add a few transactions to see where your money goes." />}
          </Card>

          <Card>
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-teal-glow">Ledger</p>
                <h2 className="mt-1 text-lg font-semibold">Add a transaction</h2>
              </div>
              <div className="grid h-8 w-8 place-items-center rounded-lg bg-teal/10 text-teal-glow"><Plus className="h-4 w-4" /></div>
            </div>
            <form className="grid gap-3" onSubmit={handleCreateTransaction}>
              <Label>Description<Input name="description" placeholder="e.g. Groceries" maxLength={240} required /></Label>
              <div className="grid grid-cols-2 gap-2">
                <Label>Amount (₹)<Input name="amount" type="number" min="0.01" step="0.01" placeholder="0.00" required /></Label>
                <Label>Type<Select name="direction"><option value="outflow">Outgoing</option><option value="inflow">Incoming</option></Select></Label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Label>Date<Input name="date" type="date" defaultValue={localDateString()} required /></Label>
                <Label>Category<Select name="category" defaultValue="Uncategorized">
                  <option value="Uncategorized">Automatic</option>
                  {categories.filter((c) => c !== "Uncategorized").map((c) => <option key={c}>{c}</option>)}
                </Select></Label>
              </div>
              <label className="flex items-center gap-2 text-xs text-muted">
                <input type="checkbox" name="remember-category" className="h-4 w-4 accent-teal" /> Remember category for this payee
              </label>
              <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Add transaction"}</Button>
            </form>
          </Card>
        </section>

        <div id="imports" className="mt-4">
          <StatementImport user={user} onImported={() => void refresh(user, month)} />
        </div>

        <div id="category-review" className="mt-4">
          <CategoryReview user={user} revision={ledgerVersion} onUpdated={() => void refresh(user, month)} />
        </div>

        <Card className="mt-4" id="transactions">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-teal-glow">Your activity</p>
              <h2 className="mt-1 text-lg font-semibold">Transaction ledger</h2>
            </div>
            <span className="rounded-full border border-border bg-raised px-2.5 py-1 text-[10px] text-muted">{ledger.total} transactions</span>
          </div>

          <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <Label className="sm:col-span-2">Search
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <Input className="pl-9" type="search" placeholder="Search payee or description" maxLength={240}
                  value={ledgerQuery.search} onChange={(e) => updateLedgerQuery({ search: e.target.value })} />
              </div>
            </Label>
            <Label>Category
              <Select value={ledgerQuery.category} onChange={(e) => updateLedgerQuery({ category: e.target.value })}>
                <option value="">All categories</option>
                {Array.from(new Set([...categories, ...ledger.categories])).sort().map((c) => <option key={c}>{c}</option>)}
              </Select>
            </Label>
            <Label>Direction
              <Select value={ledgerQuery.direction} onChange={(e) => updateLedgerQuery({ direction: e.target.value as LedgerQuery["direction"] })}>
                <option value="">All activity</option><option value="inflow">Income</option><option value="outflow">Expense</option>
              </Select>
            </Label>
            <Label>From<Input type="date" value={ledgerQuery.date_from} onChange={(e) => updateLedgerQuery({ date_from: e.target.value })} /></Label>
            <Label>To<Input type="date" value={ledgerQuery.date_to} onChange={(e) => updateLedgerQuery({ date_to: e.target.value })} /></Label>
            <Label>Sort
              <Select value={ledgerQuery.sort} onChange={(e) => updateLedgerQuery({ sort: e.target.value as LedgerQuery["sort"] })}>
                <option value="date">Date</option><option value="amount">Amount</option><option value="payee">Payee</option>
              </Select>
            </Label>
            <Label>Order
              <Select value={ledgerQuery.order} onChange={(e) => updateLedgerQuery({ order: e.target.value as LedgerQuery["order"] })}>
                <option value="desc">{ledgerQuery.sort === "date" ? "Newest first" : ledgerQuery.sort === "payee" ? "Z to A" : "High to low"}</option>
                <option value="asc">{ledgerQuery.sort === "date" ? "Oldest first" : ledgerQuery.sort === "payee" ? "A to Z" : "Low to high"}</option>
              </Select>
            </Label>
          </div>
          <div className="mb-4 flex justify-end">
            <Button variant="ghost" size="sm" onClick={() => { setLedgerQuery(initialLedgerQuery); setEditingTransaction(null); }}>Clear filters</Button>
          </div>

          {ledgerError && <p className="mb-3 rounded-md border border-red/30 bg-red/10 px-3 py-2 text-sm text-red">{ledgerError}</p>}
          {ledgerLoading && <p className="text-sm text-muted">Loading transactions…</p>}

          {ledger.items.length ? (
            <div className="grid gap-2">
              {ledger.items.map((t) => (
                <article key={t.id} className="overflow-hidden rounded-lg border border-border bg-raised">
                  <div className="flex items-center gap-4 p-3">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span className={cn("grid h-8 w-8 flex-none place-items-center rounded-full",
                        t.direction === "inflow" ? "bg-teal/15 text-teal-glow" : "bg-red/10 text-red")}>
                        {t.direction === "inflow" ? <ArrowDownRight className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                      </span>
                      <div className="min-w-0">
                        <strong className="block truncate text-sm">{t.description}</strong>
                        <time className="block text-xs text-muted" dateTime={t.transaction_date}>
                          {new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${t.transaction_date}T00:00:00`))}
                        </time>
                      </div>
                    </div>
                    <span className={cn("whitespace-nowrap font-semibold tabular-nums", t.direction === "inflow" ? "text-teal-glow" : "text-red")}>
                      {t.direction === "inflow" ? "+" : "−"}{formatMoney(t.amount_paise)}
                    </span>
                    <label className="flex items-center gap-1.5 text-xs text-muted">
                      <input type="checkbox" className="h-4 w-4 accent-teal"
                        checked={editingTransaction?.id === t.id}
                        disabled={transactionActionId === t.id}
                        onChange={(e) => setEditingTransaction(e.target.checked ? t : null)}
                        aria-label={`Edit ${t.description}`} />
                      Edit
                    </label>
                  </div>
                  {editingTransaction?.id === t.id && (
                    <form onSubmit={handleUpdateTransaction} className="grid gap-3 border-t border-border p-4 sm:grid-cols-3">
                      <Label className="sm:col-span-3">Description<Input name="edit-description" defaultValue={t.description} maxLength={240} required /></Label>
                      <Label>Date<Input name="edit-date" type="date" defaultValue={t.transaction_date} required /></Label>
                      <Label>Amount (₹)<Input name="edit-amount" type="number" min="0.01" step="0.01" defaultValue={(t.amount_paise / 100).toFixed(2)} required /></Label>
                      <Label>Direction<Select name="edit-direction" defaultValue={t.direction}><option value="outflow">Outgoing</option><option value="inflow">Incoming</option></Select></Label>
                      <Label className="sm:col-span-3">Category
                        <Select name="edit-category" defaultValue={categories.includes(t.category) ? t.category : ""} required>
                          <option value="" disabled>Select a category</option>
                          {categories.map((c) => <option key={c}>{c}</option>)}
                        </Select>
                      </Label>
                      <label className="flex items-center gap-2 text-xs text-muted sm:col-span-3">
                        <input type="checkbox" name="edit-remember-category" className="h-4 w-4 accent-teal" /> Remember category for this payee
                      </label>
                      <div className="flex gap-2 sm:col-span-3 justify-end">
                        <Button type="submit" disabled={transactionActionId === t.id}>Save</Button>
                        <Button type="button" variant="secondary" onClick={() => setEditingTransaction(null)}>Cancel</Button>
                        <Button type="button" variant="danger" disabled={transactionActionId === t.id} onClick={() => void handleDeleteTransaction(t)}>Delete</Button>
                      </div>
                    </form>
                  )}
                </article>
              ))}
            </div>
          ) : !ledgerLoading && !ledgerError ? (
            <EmptyState icon={Search} title="No matching transactions" body="Try changing your search or filters." />
          ) : null}

          <div className="mt-4 flex items-center justify-between text-xs">
            <span className="text-muted">
              {ledger.total ? `${ledgerQuery.offset + 1}–${Math.min(ledgerQuery.offset + 50, ledger.total)} of ${ledger.total}` : "0 results"}
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={ledgerQuery.offset === 0 || ledgerLoading}
                onClick={() => updateLedgerQuery({ offset: Math.max(0, ledgerQuery.offset - 50) })}>Previous</Button>
              <Button size="sm" variant="secondary" disabled={ledgerQuery.offset + 50 >= ledger.total || ledgerLoading}
                onClick={() => updateLedgerQuery({ offset: ledgerQuery.offset + 50 })}>Next</Button>
            </div>
          </div>
        </Card>

        <footer className="mt-10 py-6 text-center text-[10px] text-muted">
          FinAnalytics insights are informational and are not financial advice.
        </footer>
      </main>
    </div>
  );
}

function SummaryCard({
  label, amount, icon: Icon, tone, loading,
}: {
  label: string; amount: number; icon: typeof TrendingUp;
  tone: "positive" | "negative" | "neutral"; loading: boolean;
}) {
  const color = tone === "positive" ? "text-teal-glow" : tone === "negative" ? "text-red" : "text-ink";
  return (
    <Card>
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted">{label}</p>
        <div className={cn("grid h-8 w-8 place-items-center rounded-lg", tone === "positive" ? "bg-teal/10 text-teal-glow" : tone === "negative" ? "bg-red/10 text-red" : "bg-raised text-muted")}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className={cn("mt-4 text-3xl font-bold tracking-tight tabular-nums", color)}>
        {loading ? "—" : formatMoney(amount)}
      </div>
      <p className="mt-2 text-[11px] text-muted">
        INR · {tone === "positive" ? "Healthy movement" : tone === "negative" ? "Review your outflow" : "This month"}
      </p>
    </Card>
  );
}

function EmptyState({ icon: Icon, title, body }: { icon: typeof Wallet; title: string; body: string }) {
  return (
    <div className="grid place-items-center gap-2 py-10 text-center">
      <div className="grid h-10 w-10 place-items-center rounded-full bg-teal/10 text-teal-glow"><Icon className="h-5 w-5" /></div>
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="max-w-xs text-xs text-muted">{body}</p>
    </div>
  );
}

// suppress unused-import TS error in rare builds
void formatMoneyNoSymbol;
