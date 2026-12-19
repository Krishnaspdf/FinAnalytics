# Statement imports

> **Status (Dec 2026):** the import endpoints were part of the earlier Python/FastAPI backend and have been removed with the stack change to Go + MongoDB. The rules below are the specification the Go rebuild should match; none of these routes exist today.

## Supported files

- CSV (`.csv`), including comma-, semicolon-, tab-, or pipe-delimited files.
- Excel (`.xlsx` and legacy `.xls`); the first worksheet is used.
- Text-based PDF statements whose transaction table has recognizable date, description, and amount/debit/credit headings.

Files are limited to 10 MB. Excel files are limited to 20,000 rows and 80 columns; PDFs are limited to 50 pages and 20,000 transaction rows. Password-protected PDFs are not supported. Scanned/image-only PDFs need OCR and currently receive a clear export-to-CSV/Excel message.

## Import flow

1. The signed-in user uploads a file to `/api/v1/imports/preview`.
2. The API extracts rows and returns column names and a short sample.
3. The user maps date, description, amount or debit/credit, optional direction, and optional category columns.
4. The user confirms the import. Rows with invalid dates or amounts are skipped and reported. Exact matches to existing transactions are skipped by default; the user can choose to include them.
5. Accepted rows are stored as INR transactions using integer paise.

## Category suggestions

Automatic categorization is enabled by default during import. The preview shows suggested categories for sample rows. Saved payee rules take priority over description keyword matches. Categories supplied in the statement are preserved. Rows without a match remain Uncategorized.

Use **Category review** to approve or change suggestions in bulk. Select **Remember payee categories** to apply the chosen categories to future matching payees. Saved rules can be removed in the same panel. Turning off automatic categorization during import preserves the statement categories without applying suggestions.

The uploaded file is read in memory and is not written to disk or retained. Parsed row previews are temporarily stored in Redis under a per-user key with a 30-minute expiry. Cancelling deletes the preview immediately; expired previews cannot be confirmed.

## PDF limitations

PDF layouts vary by bank. The current parser looks for a text-based table with recognizable headings and uses the document's extracted text layout. It does not OCR scanned pages. If headings or columns are not detected reliably, the API rejects the preview rather than guessing the transaction amount. Import must always be reviewed before saving.

## Duplicate handling

The importer compares date, normalized description, amount, and direction against the user's existing ledger and earlier rows in the same file. This is a likely-duplicate heuristic, not a bank-provided transaction identifier. Review the duplicate option when a statement may contain two legitimate identical transactions.

## Local requirement

Redis must be running for imports. From the repository root, start it with `docker compose up -d redis`; the Go rebuild will read `REDIS_URL` from the root `.env` the same way.
