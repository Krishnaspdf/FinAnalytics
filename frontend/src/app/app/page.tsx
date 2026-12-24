"use client";
import { ArrowDownRight, ArrowUpRight, BarChart3, FileSpreadsheet, Plus, Receipt, TrendingUp, Wallet } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useMonth } from "@/components/dashboard/useMonth";

export default function OverviewPage() {
  const month = useMonth();

  return (
    <DashboardShell
      title="Overview"
      description={`A summary of your money for ${month.label}.`}
      month={{ label: month.label, onPrev: month.prev, onNext: month.next, canNext: !month.isCurrent }}
      actions={
        <>
          <button className="btn" disabled title="Transactions endpoint not available yet"><Plus size={14} /> Add transaction</button>
          <button className="btn btn--primary" disabled title="Imports endpoint not available yet"><FileSpreadsheet size={14} /> Import statement</button>
        </>
      }
    >
      <div className="banner banner--info" role="status">
        <TrendingUp size={16} aria-hidden style={{ flex: "none", marginTop: 1 }} />
        <div>
          <b>The ledger is being rebuilt on Go + MongoDB.</b>
          <div className="banner__body">
            Account creation works today. Transactions, imports, trends and activity review will light up as the Go endpoints
            land. See <code style={{ fontFamily: "var(--fin-mono)" }}>docs/decisions/0001-go-mongo-stack.md</code> for the plan.
          </div>
        </div>
      </div>

      <section className="stat-row" aria-label="Monthly totals">
        <Stat label="Money in" icon={<ArrowDownRight size={16} />} tone="pos" />
        <Stat label="Money out" icon={<ArrowUpRight size={16} />} tone="neg" />
        <Stat label="Net cash flow" icon={<Wallet size={16} />} />
      </section>

      <section className="dash-split">
        <article className="dash-panel">
          <header className="dash-panel__head">
            <h2>Monthly trend</h2>
            <span className="sub">Last 6 months · INR</span>
          </header>
          <div className="dash-panel__body">
            <div className="ghost-chart" aria-hidden>
              {Array.from({ length: 12 }, (_, i) => (
                <i key={i} style={{ height: `${28 + ((i * 17) % 60)}%` }} />
              ))}
            </div>
            <div className="empty" style={{ marginTop: 16 }}>
              <span className="empty__icon"><BarChart3 size={18} /></span>
              <span className="empty__title">No trend data yet</span>
              <p className="empty__body">Trends show once there&apos;s at least one month of recorded activity. The trends endpoint arrives with the ledger rebuild.</p>
            </div>
          </div>
        </article>

        <article className="dash-panel">
          <header className="dash-panel__head">
            <h2>By category</h2>
            <span className="sub">{month.label}</span>
          </header>
          <div className="dash-panel__body">
            <div className="cat-list" aria-hidden>
              {[["Rent", 0.65], ["Food", 0.4], ["Shopping", 0.3], ["Travel", 0.22], ["Subscriptions", 0.14]].map(([name, pct]) => (
                <div className="cat-row" key={name as string}>
                  <span>{name}</span>
                  <span className="cat-row__bar"><span className="cat-row__fill" style={{ width: `${(pct as number) * 100}%`, opacity: 0.35 }} /></span>
                  <b>—</b>
                </div>
              ))}
            </div>
            <p className="empty__body" style={{ marginTop: 14, color: "var(--faint)", fontSize: 12 }}>
              Values appear once transactions are categorised.
            </p>
          </div>
        </article>
      </section>

      <article className="dash-panel" aria-label="Recent transactions">
        <header className="dash-panel__head">
          <h2>Recent transactions</h2>
          <span className="sub">Latest 10</span>
        </header>
        <div className="dash-panel__body">
          <div className="empty">
            <span className="empty__icon"><Receipt size={18} /></span>
            <span className="empty__title">No transactions yet</span>
            <p className="empty__body">
              Once the ledger endpoint is live, your most recent ten transactions will show here with inline edit and delete.
              For now, the form and imports are unavailable.
            </p>
            <div className="empty__actions">
              <button className="btn" disabled>Add transaction</button>
              <button className="btn" disabled>Import a statement</button>
            </div>
          </div>
        </div>
      </article>
    </DashboardShell>
  );
}

function Stat({ label, icon, tone }: { label: string; icon: React.ReactNode; tone?: "pos" | "neg" }) {
  const toneClass = tone === "pos" ? "is-pos" : tone === "neg" ? "is-neg" : "";
  const iconClass = tone === "pos" ? "" : tone === "neg" ? "is-red" : "is-amber";
  return (
    <div className="stat">
      <div className="stat__kv">
        <span className="stat__label">{label}</span>
        <span className={`stat__icon ${iconClass}`}>{icon}</span>
      </div>
      <div className={`stat__value is-empty ${toneClass}`}>—</div>
      <div className="stat__hint">Waiting for the ledger endpoint.</div>
    </div>
  );
}
