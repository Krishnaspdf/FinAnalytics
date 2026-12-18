"use client";

import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { createTransaction, deleteTransaction, getActivityReview, getLedger, getSummary, saveActivityFeedback, updateTransaction, type ActivityFlag, type LedgerQuery, type MonthlySummary, type Transaction } from "@/lib/api";
import { firebaseAuth, firebaseConfigured } from "@/lib/firebase";
import { StatementImport } from "@/components/StatementImport";
import { MonthlyTrends } from "@/components/MonthlyTrends";
import { CategoryReview } from "@/components/CategoryReview";

const localDateString = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};
const currentMonth = () => localDateString().slice(0, 7);
const categories = ["Food", "Transport", "Housing", "Shopping", "Health", "Salary", "Family", "Other", "Uncategorized"];
const initialLedgerQuery: LedgerQuery = { search: "", category: "", direction: "", date_from: "", date_to: "", sort: "date", order: "desc", offset: 0 };
const formatMoney = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(paise / 100);

export function FinAnalyticsApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!firebaseAuth);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);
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
      setLedgerVersion((version) => version + 1);
    } catch (cause) {
      if (sequence !== refreshSequence.current) return;
      setError(cause instanceof Error ? cause.message : "Could not load your transactions.");
    } finally {
      if (sequence === refreshSequence.current) setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!firebaseAuth) return;
    return onAuthStateChanged(firebaseAuth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        refreshSequence.current += 1;
        setSummary(null);
        setLedger({ items: [], total: 0, categories: [] });
        setLoadingData(false);
      }
    });
  }, []);

  useEffect(() => {
    const syncSection = () => setActiveSection(window.location.hash.slice(1) || "overview");
    syncSection();
    window.addEventListener("hashchange", syncSection);
    return () => window.removeEventListener("hashchange", syncSection);
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void refresh(user, month);
    });
    return () => {
      cancelled = true;
    };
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
    setLedgerQuery((previous) => ({ ...previous, ...changes, offset: changes.offset ?? 0 }));
    setEditingTransaction(null);
  }

  const monthLabel = useMemo(() => {
    const [year, number] = month.split("-").map(Number);
    return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(new Date(year, number - 1, 1));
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

  async function handleEmailAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!firebaseAuth) return;
    setError("");
    try {
      if (isCreatingAccount) await createUserWithEmailAndPassword(firebaseAuth, email, password);
      else await signInWithEmailAndPassword(firebaseAuth, email, password);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sign-in failed.");
    }
  }

  async function handleGoogleSignIn() {
    if (!firebaseAuth) return;
    setError("");
    try {
      await signInWithPopup(firebaseAuth, new GoogleAuthProvider());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Google sign-in failed.");
    }
  }

  async function handleCreateTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await createTransaction(user, {
        transaction_date: String(form.get("date")),
        description: String(form.get("description")),
        amount_rupees: String(form.get("amount")),
        direction: String(form.get("direction")) as "inflow" | "outflow",
        category: String(form.get("category")),
        remember_category: form.has("remember-category"),
      });
      formElement.reset();
      setNotice("Transaction added to your ledger.");
      await refresh(user, month);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the transaction.");
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !editingTransaction) return;
    const form = new FormData(event.currentTarget);
    setTransactionActionId(editingTransaction.id);
    setError("");
    setNotice("");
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
    } finally {
      setTransactionActionId(null);
    }
  }

  async function handleDeleteTransaction(transaction: Transaction) {
    if (!user || !window.confirm(`Delete “${transaction.description}” from your ledger? This cannot be undone.`)) return;
    setTransactionActionId(transaction.id);
    setError("");
    setNotice("");
    try {
      await deleteTransaction(user, transaction.id);
      if (editingTransaction?.id === transaction.id) setEditingTransaction(null);
      setNotice("Transaction deleted.");
      await refresh(user, month);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete the transaction.");
    } finally {
      setTransactionActionId(null);
    }
  }

  if (!authReady) return <main className="center-page"><p className="muted">Loading FinAnalytics…</p></main>;

  if (!firebaseConfigured || !firebaseAuth) {
    return (
      <main className="center-page">
        <section className="setup-card">
          <Brand />
          <p className="eyebrow">Local setup</p>
          <h1>Connect Firebase to start</h1>
          <p className="muted">Copy <code>.env.example</code> to <code>.env.local</code> in <code>frontend/</code>, then add your Firebase web app settings. Enable Email/Password and Google providers in Firebase Authentication.</p>
        </section>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="center-page">
        <section className="auth-card">
          <Brand />
          <p className="eyebrow">Your money, in focus</p>
          <h1>{isCreatingAccount ? "Create your account" : "Welcome back"}</h1>
          <p className="muted">A clearer view of your finances starts here.</p>
          <button className="button button-secondary full-width" onClick={handleGoogleSignIn}>Continue with Google</button>
          <div className="divider"><span>or continue with email</span></div>
          <form className="form-stack" onSubmit={handleEmailAuth}>
            <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required /></label>
            <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={isCreatingAccount ? "new-password" : "current-password"} minLength={6} required /></label>
            <button className="button button-primary full-width" type="submit">{isCreatingAccount ? "Create account" : "Sign in"}</button>
          </form>
          <button className="text-button" onClick={() => setIsCreatingAccount((value) => !value)}>
            {isCreatingAccount ? "Already have an account? Sign in" : "New to FinAnalytics? Create an account"}
          </button>
          {error && <p className="error-message" role="alert">{error}</p>}
        </section>
      </main>
    );
  }

  const maxCategory = Math.max(1, ...(summary?.category_totals.map((item) => item.amount_paise) ?? []));

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand />
        <p className="nav-label">WORKSPACE</p>
        <nav aria-label="Main navigation">
          <a className={`nav-link ${activeSection === "overview" ? "active" : ""}`} href="#overview"><span className="nav-icon">◫</span> Overview</a>
          <a className={`nav-link ${activeSection === "transactions" ? "active" : ""}`} href="#transactions"><span className="nav-icon">↕</span> Transactions</a>
          <a className={`nav-link ${activeSection === "category-review" ? "active" : ""}`} href="#category-review"><span className="nav-icon">▦</span> Smart categorization</a>
          <a className={`nav-link ${activeSection === "imports" ? "active" : ""}`} href="#imports"><span className="nav-icon">⇧</span> Import statement</a>
          <a className="nav-link disabled" aria-disabled="true"><span className="nav-icon">◎</span> Insights <span className="soon">Soon</span></a>
        </nav>
        <div className="sidebar-bottom">
          <div className="profile-row"><span className="avatar">{user.email?.[0]?.toUpperCase() ?? "U"}</span><span className="profile-email">{user.email}</span></div>
          <button className="text-button signout" onClick={() => firebaseAuth && void signOut(firebaseAuth)}>Sign out</button>
        </div>
      </aside>

      <main className="main-content" id="overview">
        <header className="topbar">
          <div><p className="eyebrow">PERSONAL FINANCE</p><h1>Overview</h1></div>
          <label className="month-picker">Month <input type="month" value={month} onChange={(event) => setMonth(event.target.value)} aria-label="Select dashboard month" /></label>
        </header>

        {error && <p className="notice error-message" role="alert">{error}</p>}
        {notice && <p className="notice success-message" role="status">{notice}</p>}

        <section className="summary-grid" aria-label={`${monthLabel} account summary`}>
          <SummaryCard label="Money in" amount={summary?.inflow_paise ?? 0} tone="positive" loading={loadingData} />
          <SummaryCard label="Money out" amount={summary?.outflow_paise ?? 0} tone="neutral" loading={loadingData} />
          <SummaryCard label="Net cash flow" amount={summary?.net_paise ?? 0} tone={(summary?.net_paise ?? 0) >= 0 ? "positive" : "negative"} loading={loadingData} />
        </section>

        <MonthlyTrends user={user} month={month} revision={ledgerVersion} />

        <section className="panel review-panel" id="review">
          <div className="panel-heading"><div><p className="eyebrow">ACTIVITY CHECK</p><h2>Unusual activity review</h2></div><span className="count-chip">{activityFlags.length} to review</span></div>
          <p className="review-explainer">Flags compare activity with your recent history and look for repeated similar payments. These are review prompts, not fraud alerts.</p>
          {activityFlags.length ? <div className="review-list">{activityFlags.map((flag) => <article className="review-item" key={flag.transaction_id}>
            <div className="review-title"><strong>{flag.description}</strong><span className={`amount-${flag.direction}`}>{flag.direction === "inflow" ? "+" : "−"}{formatMoney(flag.amount_paise)}</span></div>
            <p>{flag.reasons.map((reason) => reason.text).join(" ")}{flag.history_samples < 5 ? " Limited history is available for this payee; no personal amount baseline was used." : ""}</p>
            <div className="review-actions"><button className="button button-secondary" type="button" disabled={transactionActionId === flag.transaction_id} onClick={() => void submitActivityFeedback(flag, "expected")}>Expected</button><button className="button button-secondary" type="button" disabled={transactionActionId === flag.transaction_id} onClick={() => void submitActivityFeedback(flag, "not_useful")}>Not useful</button><button className="text-button" type="button" disabled={transactionActionId === flag.transaction_id} onClick={() => void submitActivityFeedback(flag, "expected", "trusted")}>Trust payee</button><button className="text-button" type="button" disabled={transactionActionId === flag.transaction_id} onClick={() => void submitActivityFeedback(flag, "expected", "recurring")}>Recurring</button></div>
          </article>)}</div> : <EmptyState title="Nothing unusual to review" body="Large or frequently repeated transactions will appear here." />}
        </section>

        <section className="content-grid">
          <article className="panel category-panel">
            <div className="panel-heading"><div><p className="eyebrow">SPENDING BREAKDOWN</p><h2>By category</h2></div><span className="period-chip">{monthLabel}</span></div>
            {summary?.category_totals.length ? <div className="category-list">
              {summary.category_totals.map((item) => <div className="category-item" key={item.category}>
                <div className="category-meta"><span>{item.category}</span><strong>{formatMoney(item.amount_paise)}</strong></div>
                <div className="bar-track" role="img" aria-label={`${item.category}: ${formatMoney(item.amount_paise)}`}><span className="bar-fill" style={{ width: `${Math.max(3, item.amount_paise / maxCategory * 100)}%` }} /></div>
              </div>)}
            </div> : <EmptyState title="Your spending will show here" body="Add a few transactions to see where your money goes." />}
          </article>

          <article className="panel quick-add-panel">
            <div className="panel-heading"><div><p className="eyebrow">LEDGER</p><h2>Add a transaction</h2></div><span className="add-mark">＋</span></div>
            <form className="form-stack transaction-form" onSubmit={handleCreateTransaction}>
              <label>Description<input name="description" placeholder="e.g. Groceries" maxLength={240} required /></label>
              <div className="form-row">
                <label>Amount (₹)<input name="amount" type="number" min="0.01" step="0.01" placeholder="0.00" required /></label>
                <label>Type<select name="direction"><option value="outflow">Outgoing</option><option value="inflow">Incoming</option></select></label>
              </div>
              <div className="form-row">
                <label>Date<input name="date" type="date" defaultValue={localDateString()} required /></label>
                <label>Category<select name="category" defaultValue="Uncategorized"><option value="Uncategorized">Automatic</option>{categories.filter((category) => category !== "Uncategorized").map((category) => <option key={category}>{category}</option>)}</select></label>
              </div>
              <label className="checkbox-row"><input name="remember-category" type="checkbox" /> Remember selected category for this payee</label>
              <button className="button button-primary" type="submit" disabled={saving}>{saving ? "Saving…" : "Add transaction"}</button>
            </form>
          </article>
        </section>

        <StatementImport user={user} onImported={() => void refresh(user, month)} />

        <CategoryReview user={user} revision={ledgerVersion} onUpdated={() => void refresh(user, month)} />

        <section className="panel transactions-panel" id="transactions">
          <div className="panel-heading"><div><p className="eyebrow">YOUR ACTIVITY</p><h2>Transaction ledger</h2></div><span className="count-chip">{ledger.total} transactions</span></div>
          <div className="ledger-filters">
            <label className="ledger-search">Search payee or description<input type="search" placeholder="Search transactions" maxLength={240} value={ledgerQuery.search} onChange={(event) => updateLedgerQuery({ search: event.target.value })} /></label>
            <label>Category<select value={ledgerQuery.category} onChange={(event) => updateLedgerQuery({ category: event.target.value })}><option value="">All categories</option>{Array.from(new Set([...categories, ...ledger.categories])).sort().map((category) => <option key={category}>{category}</option>)}</select></label>
            <label>Direction<select value={ledgerQuery.direction} onChange={(event) => updateLedgerQuery({ direction: event.target.value as LedgerQuery["direction"] })}><option value="">All activity</option><option value="inflow">Income</option><option value="outflow">Expense</option></select></label>
            <label>From date<input type="date" value={ledgerQuery.date_from} onChange={(event) => updateLedgerQuery({ date_from: event.target.value })} /></label>
            <label>To date<input type="date" value={ledgerQuery.date_to} onChange={(event) => updateLedgerQuery({ date_to: event.target.value })} /></label>
            <label>Sort by<select value={ledgerQuery.sort} onChange={(event) => updateLedgerQuery({ sort: event.target.value as LedgerQuery["sort"] })}><option value="date">Date</option><option value="amount">Amount</option><option value="payee">Payee</option></select></label>
            <label>Order<select value={ledgerQuery.order} onChange={(event) => updateLedgerQuery({ order: event.target.value as LedgerQuery["order"] })}><option value="desc">{ledgerQuery.sort === "date" ? "Newest first" : ledgerQuery.sort === "payee" ? "Z to A" : "High to low"}</option><option value="asc">{ledgerQuery.sort === "date" ? "Oldest first" : ledgerQuery.sort === "payee" ? "A to Z" : "Low to high"}</option></select></label>
            <button className="button button-secondary" type="button" onClick={() => { setLedgerQuery(initialLedgerQuery); setEditingTransaction(null); }}>Clear filters</button>
          </div>
          {ledgerError && <p className="notice error-message" role="alert">{ledgerError}</p>}
          {ledgerLoading && <p className="muted" role="status">Loading transactions…</p>}
          {ledger.items.length ? <div className="ledger-list">{ledger.items.map((transaction) => <article className="ledger-entry" key={transaction.id}>
            <div className="ledger-row">
              <div className="ledger-payee"><span className={`transaction-dot ${transaction.direction}`} /><div><strong>{transaction.description}</strong><time dateTime={transaction.transaction_date}>{new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${transaction.transaction_date}T00:00:00`))}</time></div></div>
              <span className={`ledger-amount amount-${transaction.direction}`}>{transaction.direction === "inflow" ? "+" : "−"}{formatMoney(transaction.amount_paise)}</span>
              <label className="ledger-edit-toggle"><input type="checkbox" checked={editingTransaction?.id === transaction.id} disabled={transactionActionId === transaction.id} onChange={(event) => setEditingTransaction(event.target.checked ? transaction : null)} aria-label={`Edit ${transaction.description}`} /><span>Edit</span></label>
            </div>
            {editingTransaction?.id === transaction.id && <form className="edit-transaction-form ledger-editor" onSubmit={handleUpdateTransaction}>
              <label>Description<input name="edit-description" defaultValue={transaction.description} maxLength={240} required /></label>
              <label>Date<input name="edit-date" type="date" defaultValue={transaction.transaction_date} required /></label>
              <label>Amount (₹)<input name="edit-amount" type="number" min="0.01" step="0.01" defaultValue={(transaction.amount_paise / 100).toFixed(2)} required /></label>
              <label>Direction<select name="edit-direction" defaultValue={transaction.direction}><option value="outflow">Outgoing</option><option value="inflow">Incoming</option></select></label>
              <label>Category<select name="edit-category" defaultValue={categories.includes(transaction.category) ? transaction.category : ""} required><option value="" disabled>Select a category</option>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
              <label className="checkbox-row"><input name="edit-remember-category" type="checkbox" /> Remember category for this payee</label>
              <div className="transaction-actions"><button className="button button-primary" type="submit" disabled={transactionActionId === transaction.id}>Save</button><button className="button button-secondary" type="button" onClick={() => setEditingTransaction(null)}>Cancel</button><button className="text-button danger-button" type="button" disabled={transactionActionId === transaction.id} onClick={() => void handleDeleteTransaction(transaction)}>Delete</button></div>
            </form>}
          </article>)}</div> : !ledgerLoading && !ledgerError && <EmptyState title="No matching transactions" body="Try changing your search or filters." />}
          <div className="ledger-pagination"><span className="muted">{ledger.total ? `${ledgerQuery.offset + 1}–${Math.min(ledgerQuery.offset + 50, ledger.total)} of ${ledger.total}` : "0 results"}</span><div className="transaction-actions"><button className="button button-secondary" disabled={ledgerQuery.offset === 0 || ledgerLoading} onClick={() => updateLedgerQuery({ offset: Math.max(0, ledgerQuery.offset - 50) })}>Previous</button><button className="button button-secondary" disabled={ledgerQuery.offset + 50 >= ledger.total || ledgerLoading} onClick={() => updateLedgerQuery({ offset: ledgerQuery.offset + 50 })}>Next</button></div></div>
        </section>
        <footer className="disclaimer">FinAnalytics insights are informational and are not financial advice.</footer>
      </main>
    </div>
  );
}

function Brand() {
  return <div className="brand"><span className="brand-mark">F</span><span>Fin<span className="brand-accent">Analytics</span></span></div>;
}

function SummaryCard({ label, amount, tone, loading }: { label: string; amount: number; tone: "positive" | "negative" | "neutral"; loading: boolean }) {
  return <article className="panel summary-card"><p className="summary-label">{label}</p><p className={`summary-value ${tone}`}>{loading ? "—" : formatMoney(amount)}</p><p className="summary-foot">INR · {tone === "positive" ? "Healthy movement" : tone === "negative" ? "Review your outflow" : "This month"}</p></article>;
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return <div className="empty-state"><span className="empty-icon">↗</span><h3>{title}</h3><p>{body}</p></div>;
}
