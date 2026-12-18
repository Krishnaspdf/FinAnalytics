"use client";

import type { User } from "firebase/auth";
import { useEffect, useState } from "react";
import { assignCategories, deleteCategoryRule, getCategoryReview, getCategoryRules, type CategoryRule, type CategorySuggestion } from "@/lib/api";

const pageSize = 50;

export function CategoryReview({ user, revision, onUpdated }: { user: User; revision: number; onUpdated: () => void }) {
  const [scope, setScope] = useState<"uncategorized" | "all">("uncategorized");
  const [offset, setOffset] = useState(0);
  const [items, setItems] = useState<CategorySuggestion[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [rules, setRules] = useState<CategoryRule[]>([]);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [choices, setChoices] = useState<Record<number, string>>({});
  const [bulkCategory, setBulkCategory] = useState("");
  const [remember, setRemember] = useState(false);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const [review, savedRules] = await Promise.all([getCategoryReview(user, scope, offset), getCategoryRules(user)]);
        if (cancelled) return;
        setItems(review.items);
        setCategories(review.categories);
        setTotal(review.total);
        setRules(savedRules);
        setSelected([]);
        setChoices({});
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Could not load category review.");
      }
    }, 0);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [user, scope, offset, revision, version]);

  const choiceFor = (item: CategorySuggestion) => choices[item.id] ?? (item.category === "Uncategorized" ? item.suggestion ?? item.category : item.category);
  function toggle(id: number) {
    setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }
  async function save(single?: CategorySuggestion) {
    if (!single && !selected.length) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const assignments = single
        ? [{ id: single.id, category: choiceFor(single) }]
        : items.filter((item) => selected.includes(item.id)).map((item) => ({ id: item.id, category: bulkCategory || choiceFor(item) }));
      const result = await assignCategories(user, assignments, remember);
      setMessage(`Updated ${result.updated} transactions${result.rules_saved ? ` and saved ${result.rules_saved} payee rules` : ""}.`);
      setSelected([]); setBulkCategory("");
      if (scope === "uncategorized" && offset >= total - result.updated) {
        setOffset(Math.max(0, Math.floor((total - result.updated - 1) / pageSize) * pageSize));
      }
      setVersion((value) => value + 1);
      onUpdated();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save categories.");
    } finally { setBusy(false); }
  }
  async function removeRule(id: number) {
    setBusy(true); setError(""); setMessage("");
    try {
      await deleteCategoryRule(user, id);
      setMessage("Payee rule removed.");
      setVersion((value) => value + 1);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not remove the rule."); }
    finally { setBusy(false); }
  }
  return <section className="panel category-review-panel" id="category-review">
    <div className="panel-heading"><div><p className="eyebrow">ORGANIZE LEDGER</p><h2>Category review</h2></div><span className="count-chip">{total} transactions</span></div>
    <p className="muted">Review suggested categories, select transactions for bulk changes, and remember categories for matching payees.</p>
    <div className="category-review-tools">
      <label>Show<select value={scope} onChange={(event) => { setScope(event.target.value as "uncategorized" | "all"); setOffset(0); setSelected([]); }}><option value="uncategorized">Uncategorized</option><option value="all">All transactions</option></select></label>
      <label>Bulk category<select value={bulkCategory} onChange={(event) => setBulkCategory(event.target.value)}><option value="">Use each row’s category</option>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
      <label className="checkbox-row"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} /> Remember payee categories</label>
      <button className="button button-primary" disabled={busy || !selected.length} onClick={() => void save()}>Apply to selected</button>
    </div>
    {error && <p className="notice error-message" role="alert">{error}</p>}
    {message && <p className="notice success-message" role="status">{message}</p>}
    <label className="checkbox-row"><input type="checkbox" checked={items.length > 0 && selected.length === items.length} onChange={(event) => setSelected(event.target.checked ? items.map((item) => item.id) : [])} /> Select this page</label>
    <div className="category-review-list">{items.map((item) => <div className="category-review-row" key={item.id}>
      <input type="checkbox" aria-label={`Select ${item.description} on ${item.date}`} checked={selected.includes(item.id)} onChange={() => toggle(item.id)} />
      <div><strong>{item.description}</strong><small>{item.date} · {item.suggestion ? `Suggested ${item.suggestion} · ${item.reason}` : "No automatic suggestion"}</small></div>
      <select aria-label={`Category for ${item.description} on ${item.date}`} value={choiceFor(item)} onChange={(event) => setChoices((current) => ({ ...current, [item.id]: event.target.value }))}>
        {!categories.includes(choiceFor(item)) && <option value={choiceFor(item)}>{choiceFor(item)}</option>}{categories.map((category) => <option key={category}>{category}</option>)}
      </select>
      <button className="button button-secondary" type="button" disabled={busy || choiceFor(item) === item.category} onClick={() => void save(item)}>Save category</button>
    </div>)}</div>
    {!items.length && <p className="muted">No transactions in this view.</p>}
    <div className="ledger-pagination"><span className="muted">{total ? `${offset + 1}–${Math.min(offset + pageSize, total)} of ${total}` : "0 results"}</span><div className="transaction-actions"><button className="button button-secondary" disabled={!offset} onClick={() => { setOffset(Math.max(0, offset - pageSize)); setSelected([]); }}>Previous</button><button className="button button-secondary" disabled={offset + pageSize >= total} onClick={() => { setOffset(offset + pageSize); setSelected([]); }}>Next</button></div></div>
    <details className="category-rules"><summary>Saved payee rules ({rules.length})</summary>{rules.length ? rules.map((rule) => <div key={rule.id}><span>{rule.payee} · {rule.category}</span><button className="text-button danger-button" disabled={busy} onClick={() => void removeRule(rule.id)}>Remove</button></div>) : <p className="muted">Select “Remember payee categories” when applying changes to create a rule.</p>}</details>
  </section>;
}
