"use client";

import type { User } from "firebase/auth";
import { useEffect, useMemo, useState } from "react";
import { getTrends, type TrendMonth } from "@/lib/api";

const money = (amount: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(amount / 100);
const monthLabel = (month: string, year = false) => new Intl.DateTimeFormat("en-IN", { month: "short", ...(year ? { year: "numeric" } : {}) }).format(new Date(`${month}-01T12:00:00`));
const changeLabel = (current: number, previous: number) => {
  if (!previous) return current ? "No prior value" : "No change";
  const change = (current - previous) / Math.abs(previous) * 100;
  return `${change > 0 ? "+" : ""}${change.toFixed(1)}%`;
};

export function MonthlyTrends({ user, month, revision }: { user: User; month: string; revision: number }) {
  const [range, setRange] = useState<3 | 6 | 12>(6);
  const [data, setData] = useState<{ previous: TrendMonth; months: TrendMonth[] } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setError("");
      setData(null);
      setSelected(null);
      try {
        const result = await getTrends(user, month, range);
        if (!cancelled) setData(result);
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Could not load monthly trends.");
      }
    }, 0);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [user, month, range, revision]);

  const points = data?.months ?? [];
  const index = Math.max(0, points.findIndex((point) => point.month === selected));
  const active = selected ? points[index] : points[points.length - 1];
  const previous = active ? (points[points.indexOf(active) - 1] ?? data?.previous) : undefined;
  const max = Math.max(1, ...points.flatMap((point) => [point.inflow_paise, point.outflow_paise]));
  const categoryChanges = useMemo(() => {
    if (!active || !previous) return [];
    const keys = new Set([...Object.keys(active.categories), ...Object.keys(previous.categories)]);
    return Array.from(keys, (category) => ({ category, current: active.categories[category] ?? 0, previous: previous.categories[category] ?? 0 }))
      .sort((a, b) => b.current - a.current);
  }, [active, previous]);

  return <section className="panel trends-panel" id="trends">
    <div className="panel-heading"><div><p className="eyebrow">CASH FLOW</p><h2>Monthly trends</h2></div>
      <label className="trend-range">Period<select value={range} onChange={(event) => setRange(Number(event.target.value) as 3 | 6 | 12)}><option value={3}>3 months</option><option value={6}>6 months</option><option value={12}>12 months</option></select></label>
    </div>
    {error && <p className="notice error-message" role="alert">{error}</p>}
    {!data && !error && <p className="muted" role="status">Loading trends…</p>}
    {data && <>
      <div className="trend-legend"><span><i className="trend-income" />Incoming</span><span><i className="trend-expense" />Outgoing</span></div>
      <div className="trend-chart" aria-label="Monthly incoming and outgoing amounts">{points.map((point) => <button key={point.month} type="button" className={`trend-column ${active?.month === point.month ? "selected" : ""}`} aria-pressed={active?.month === point.month} aria-label={`${monthLabel(point.month, true)}, incoming ${money(point.inflow_paise)}, outgoing ${money(point.outflow_paise)}`} onClick={() => setSelected(point.month)}>
        <span className="trend-bars"><span className="trend-bar trend-income" style={{ height: `${point.inflow_paise / max * 100}%` }} /><span className="trend-bar trend-expense" style={{ height: `${point.outflow_paise / max * 100}%` }} /></span>
        <span className="trend-month">{monthLabel(point.month)}<small>{point.month.slice(0, 4)}</small></span>
      </button>)}</div>
      {active && <div className="trend-detail"><h3>{monthLabel(active.month, true)}</h3><div className="trend-totals"><span>Incoming <strong className="amount-inflow">{money(active.inflow_paise)}</strong><small>vs previous month · {changeLabel(active.inflow_paise, previous?.inflow_paise ?? 0)}</small></span><span>Outgoing <strong className="trend-expense-text">{money(active.outflow_paise)}</strong><small>vs previous month · {changeLabel(active.outflow_paise, previous?.outflow_paise ?? 0)}</small></span><span>Net cash flow <strong>{money(active.net_paise)}</strong><small>vs previous month · {changeLabel(active.net_paise, previous?.net_paise ?? 0)}</small></span></div>
        <h3>Category spending vs previous month</h3>
        {categoryChanges.length ? <div className="trend-categories">{categoryChanges.map((item) => <div key={item.category}><span>{item.category}</span><strong>{money(item.current)}</strong><span className="muted">{changeLabel(item.current, item.previous)}</span></div>)}</div> : <p className="muted">No category spending recorded for these months.</p>}
      </div>}
    </>}
  </section>;
}
