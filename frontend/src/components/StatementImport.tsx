"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import type { User } from "firebase/auth";

import {
  confirmStatement,
  discardStatementPreview,
  previewStatement,
  previewStatementCategories,
  type ImportMapping,
  type ImportPreview,
  type ImportResult,
} from "@/lib/api";

const emptyMapping: ImportMapping = {
  date_index: -1,
  description_index: -1,
  amount_index: null,
  debit_index: null,
  credit_index: null,
  direction_index: null,
  category_index: null,
  default_direction: "outflow",
};

function guessIndex(columns: string[], patterns: RegExp[]): number | null {
  const index = columns.findIndex((column) => patterns.some((pattern) => pattern.test(column)));
  return index < 0 ? null : index;
}

function inferMapping(columns: string[]): ImportMapping {
  const debit = guessIndex(columns, [/^debit(?: amount)?$/i, /withdraw/i]);
  const credit = guessIndex(columns, [/^credit(?: amount)?$/i, /deposit/i]);
  const amount = guessIndex(columns, [/^amount(?:\s.*)?$/i, /txn amount/i, /transaction amount/i, /withdrawal amount/i, /deposit amount/i]);
  return {
    ...emptyMapping,
    date_index: guessIndex(columns, [/transaction date/i, /txn date/i, /^date$/i, /value date/i]) ?? -1,
    description_index: guessIndex(columns, [/description/i, /narration/i, /particulars/i, /transaction details/i, /remarks/i]) ?? -1,
    amount_index: debit === null && credit === null ? amount : null,
    debit_index: debit,
    credit_index: credit,
    direction_index: guessIndex(columns, [/direction/i, /transaction type/i, /^type$/i, /dr.?cr/i]),
    category_index: guessIndex(columns, [/category/i]),
  };
}

export function StatementImport({ user, onImported }: { user: User; onImported: () => void }) {
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [mapping, setMapping] = useState<ImportMapping>(emptyMapping);
  const [useDebitCredit, setUseDebitCredit] = useState(false);
  const [includeDuplicates, setIncludeDuplicates] = useState(false);
  const [autoCategorize, setAutoCategorize] = useState(true);
  const [suggestions, setSuggestions] = useState<{ category: string; reason: string }[]>([]);
  const [suggestionError, setSuggestionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);
  const [fileName, setFileName] = useState("");

  const selectedColumns = [
    mapping.date_index,
    mapping.description_index,
    ...(useDebitCredit
      ? [mapping.debit_index, mapping.credit_index]
      : [mapping.amount_index, mapping.direction_index]),
    mapping.category_index,
  ].filter((index): index is number => index !== null && index >= 0);
  const mappingHasNoConflicts = new Set(selectedColumns).size === selectedColumns.length;
  const mappingReady = mapping.date_index >= 0
    && mapping.description_index >= 0
    && mappingHasNoConflicts
    && (useDebitCredit
      ? mapping.debit_index !== null || mapping.credit_index !== null
      : mapping.amount_index !== null);

  useEffect(() => {
    if (!preview || !mappingReady || !autoCategorize) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSuggestions([]); setSuggestionError("");
      try {
        const result = await previewStatementCategories(user, preview.preview_id, mapping);
        if (!cancelled) setSuggestions(result);
      } catch (cause) {
        if (!cancelled) setSuggestionError(cause instanceof Error ? cause.message : "Could not preview categories.");
      }
    }, 300);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [user, preview, mapping, mappingReady, autoCategorize]);

  async function handlePreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = new FormData(event.currentTarget).get("statement");
    if (!(file instanceof File) || !file.size) {
      setError("Choose a statement file first.");
      return;
    }
    setBusy(true);
    setError("");
    setResult(null);
    setIncludeDuplicates(false);
    setAutoCategorize(true);
    try {
      const next = await previewStatement(user, file);
      setPreview(next);
      setFileName(next.filename);
      const inferred = inferMapping(next.columns);
      setMapping(inferred);
      setUseDebitCredit(inferred.debit_index !== null || inferred.credit_index !== null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not read this statement.");
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirm() {
    if (!preview || !mappingReady) return;
    setBusy(true);
    setError("");
    try {
      const completed = await confirmStatement(user, preview.preview_id, mapping, includeDuplicates, autoCategorize);
      setResult(completed);
      setPreview(null);
      onImported();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not import these transactions.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    if (preview) {
      try { await discardStatementPreview(user, preview.preview_id); } catch { /* TTL clears abandoned previews. */ }
    }
    setPreview(null);
    setResult(null);
    setError("");
    setFileName("");
  }

  function selectMapping(
    field: "date_index" | "description_index" | "amount_index" | "debit_index" | "credit_index" | "direction_index" | "category_index",
    value: string,
  ) {
    const selected = value === "" ? null : Number(value);
    setMapping((current) => {
      if (field === "date_index") return { ...current, date_index: selected ?? -1 };
      if (field === "description_index") return { ...current, description_index: selected ?? -1 };
      return { ...current, [field]: selected } as ImportMapping;
    });
  }

  const columnOptions = useMemo(() => preview?.columns.map((column, index) => ({ column, index })) ?? [], [preview]);
  const invalidRows = result?.invalid_rows ?? [];

  return (
    <section className="panel import-panel" id="imports">
      <div className="panel-heading">
        <div><p className="eyebrow">STATEMENT IMPORT</p><h2>Bring in your transactions</h2></div>
        <span className="period-chip">PDF · CSV · Excel</span>
      </div>
      <p className="import-intro">Your file is parsed into a temporary preview. Review the columns and rows before confirming; the original file is not saved.</p>

      {!preview && !result && <form className="upload-row" onSubmit={handlePreview}>
        <label className="file-input-label">Choose a statement
          <input name="statement" type="file" accept=".pdf,.csv,.xlsx,.xls,application/pdf,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" required />
        </label>
        <button className="button button-primary" type="submit" disabled={busy}>{busy ? "Reading statement…" : "Preview import"}</button>
      </form>}

      {preview && <div className="import-review">
        <div className="import-file-meta"><span className="file-badge">{preview.format.toUpperCase()}</span><strong>{fileName}</strong><span className="muted">{preview.total_rows.toLocaleString("en-IN")} rows found · preview expires in 30 minutes</span></div>
        <div className="mapping-grid">
          <MappingSelect label="Date column" value={mapping.date_index} options={columnOptions} required onChange={(value) => selectMapping("date_index", value)} />
          <MappingSelect label="Description / payee" value={mapping.description_index} options={columnOptions} required onChange={(value) => selectMapping("description_index", value)} />
          <label className="mapping-field">Amount format<select value={useDebitCredit ? "split" : "single"} onChange={(event) => {
            const split = event.target.value === "split";
            setUseDebitCredit(split);
            setMapping((current) => split
              ? { ...current, amount_index: null, direction_index: null }
              : { ...current, debit_index: null, credit_index: null });
          }}><option value="single">One amount column</option><option value="split">Separate debit and credit</option></select></label>
          {useDebitCredit ? <>
            <MappingSelect label="Debit / money out" value={mapping.debit_index} options={columnOptions} onChange={(value) => selectMapping("debit_index", value)} />
            <MappingSelect label="Credit / money in" value={mapping.credit_index} options={columnOptions} onChange={(value) => selectMapping("credit_index", value)} />
          </> : <>
            <MappingSelect label="Amount column" value={mapping.amount_index} options={columnOptions} required onChange={(value) => selectMapping("amount_index", value)} />
            <MappingSelect label="Direction column (optional)" value={mapping.direction_index} options={columnOptions} onChange={(value) => selectMapping("direction_index", value)} />
          </>}
          <MappingSelect label="Category column (optional)" value={mapping.category_index} options={columnOptions} onChange={(value) => selectMapping("category_index", value)} />
          {!useDebitCredit && mapping.direction_index === null && <label className="mapping-field">Positive amounts mean<select value={mapping.default_direction} onChange={(event) => setMapping((current) => ({ ...current, default_direction: event.target.value as "inflow" | "outflow" }))}><option value="outflow">Money out</option><option value="inflow">Money in</option></select></label>}
        </div>
        <div className="preview-table-wrap"><table><thead><tr>{preview.columns.map((column, index) => <th key={`${column}-${index}`} scope="col">{column}</th>)}{autoCategorize && mappingReady && <th scope="col">Category suggestion</th>}</tr></thead><tbody>
          {preview.sample_rows.map((row, rowIndex) => <tr key={rowIndex}>{preview.columns.map((_, columnIndex) => <td key={columnIndex}>{row[columnIndex] || "—"}</td>)}{autoCategorize && mappingReady && <td>{suggestions[rowIndex] ? `${suggestions[rowIndex].category} · ${suggestions[rowIndex].reason}` : "—"}</td>}</tr>)}
        </tbody></table></div>
        {suggestionError && autoCategorize && <p className="import-hint" role="status">{suggestionError}</p>}
        <label className="checkbox-row"><input type="checkbox" checked={autoCategorize} onChange={(event) => setAutoCategorize(event.target.checked)} /> Automatically categorize uncategorized rows using saved payee rules and description matches</label>
        <label className="checkbox-row"><input type="checkbox" checked={includeDuplicates} onChange={(event) => setIncludeDuplicates(event.target.checked)} /> Include rows that match existing transactions</label>
        <p className="import-hint">Rows that cannot be read will be skipped and listed after import. Amounts are treated as INR. Check the mapping and inflow/outflow choice before confirming.</p>
        {!mappingReady && <p className="import-hint" role="status">Choose date, description, and amount columns (or debit/credit columns). Each mapped field must use a different column to enable import.</p>}
        <div className="import-actions"><button className="button button-secondary" type="button" onClick={() => void handleCancel()} disabled={busy}>Cancel</button><button className="button button-primary" type="button" onClick={() => void handleConfirm()} disabled={busy || !mappingReady}>{busy ? "Importing…" : "Confirm and import"}</button></div>
      </div>}

      {result && <div className="import-result" role="status">
        <p className="success-message">{result.message}</p>
        {invalidRows.length > 0 && <details><summary>Review rows skipped because they could not be read</summary><ul>{invalidRows.map((row) => <li key={`${row.row}-${row.reason}`}>Row {row.row}: {row.reason}</li>)}</ul></details>}
        <button className="button button-secondary" type="button" onClick={() => { setResult(null); setFileName(""); }}>Import another statement</button>
      </div>}

      {error && <p className="error-message import-error" role="alert">{error}</p>}
    </section>
  );
}

function MappingSelect({ label, value, options, required, onChange }: {
  label: string;
  value: number | null;
  options: { column: string; index: number }[];
  required?: boolean;
  onChange: (value: string) => void;
}) {
  return <label className="mapping-field">{label}{required && <span className="required-mark"> required</span>}
    <select value={value === null || value < 0 ? "" : value} onChange={(event) => onChange(event.target.value)}>
      <option value="">Choose a column</option>
      {options.map(({ column, index }) => <option value={index} key={`${column}-${index}`}>{column}</option>)}
    </select>
  </label>;
}
