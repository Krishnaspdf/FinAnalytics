import csv
import io
import re
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any

from openpyxl import load_workbook
from pypdf import PdfReader

MAX_ROWS = 20_000
MAX_COLUMNS = 80
HEADER_SCAN_ROWS = 20


class ImportParseError(ValueError):
    pass


@dataclass
class ParsedStatement:
    columns: list[str]
    rows: list[list[str]]
    format: str


def _cell_text(value: Any, *, date_mode: int | None = None) -> str:
    if value is None:
        return ""
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    if date_mode is not None:
        try:
            from xlrd import xldate_as_datetime

            return xldate_as_datetime(value, date_mode).date().isoformat()
        except (ImportError, ValueError, TypeError):
            pass
    if isinstance(value, float):
        return format(Decimal(str(value)).normalize(), "f")
    return str(value).strip()


def _normal(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", value.casefold()).strip()


def _header_score(row: list[str]) -> int:
    joined = " ".join(_normal(cell) for cell in row)
    has_date = bool(re.search(r"\b(date|txn date|transaction date|value date)\b", joined))
    has_description = any(
        word in joined for word in ("description", "narration", "particulars", "transaction details", "remarks")
    )
    has_amount = any(
        word in joined for word in ("amount", "debit", "withdrawal", "credit", "deposit", "withdraw")
    )
    return int(has_date) + int(has_description) + int(has_amount)


def _clean_table(raw_rows: list[list[Any]], *, date_mode: int | None = None) -> tuple[list[str], list[list[str]]]:
    if len(raw_rows) > MAX_ROWS + HEADER_SCAN_ROWS:
        raise ImportParseError(f"This file has more than {MAX_ROWS:,} rows. Split it into smaller files.")
    rows = [[_cell_text(cell, date_mode=date_mode) for cell in row] for row in raw_rows]
    rows = [row for row in rows if any(cell.strip() for cell in row)]
    if not rows:
        raise ImportParseError("No rows were found in this statement.")
    header_position = next(
        (index for index, row in enumerate(rows[:HEADER_SCAN_ROWS]) if _header_score(row) >= 2),
        0,
    )
    raw_headers = rows[header_position]
    width = max(len(raw_headers), max((len(row) for row in rows[header_position + 1 :]), default=0))
    if width > MAX_COLUMNS:
        raise ImportParseError(f"This file has too many columns. The limit is {MAX_COLUMNS}.")
    headers: list[str] = []
    used: dict[str, int] = {}
    for index in range(width):
        header = raw_headers[index].strip() if index < len(raw_headers) else ""
        header = header or f"Column {index + 1}"
        used[header] = used.get(header, 0) + 1
        if used[header] > 1:
            header = f"{header} ({used[header]})"
        headers.append(header[:100])
    data = [row + [""] * (width - len(row)) for row in rows[header_position + 1 :]]
    data = [row[:width] for row in data if any(cell.strip() for cell in row)]
    if not data:
        raise ImportParseError("No transaction rows were found below the column headings.")
    if len(data) > MAX_ROWS:
        raise ImportParseError(f"This file has more than {MAX_ROWS:,} rows. Split it into smaller files.")
    return headers, data


def parse_csv(data: bytes) -> ParsedStatement:
    text = None
    for encoding in ("utf-8-sig", "utf-8", "cp1252"):
        try:
            text = data.decode(encoding)
            break
        except UnicodeDecodeError:
            continue
    if text is None:
        raise ImportParseError("This CSV encoding could not be read. Save it as UTF-8 and try again.")
    sample = text[:8192]
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters=",;\t|")
    except csv.Error:
        dialect = csv.excel
    try:
        reader = csv.reader(io.StringIO(text), dialect)
        raw_rows = []
        for row in reader:
            raw_rows.append(row)
            if len(raw_rows) > MAX_ROWS + HEADER_SCAN_ROWS:
                raise ImportParseError(f"This file has more than {MAX_ROWS:,} rows. Split it into smaller files.")
    except ImportParseError:
        raise
    except csv.Error:
        raise ImportParseError("The CSV rows could not be parsed. Check the file and try again.") from None
    headers, rows = _clean_table(raw_rows)
    return ParsedStatement(headers, rows, "csv")


def parse_excel(data: bytes, extension: str) -> ParsedStatement:
    try:
        if extension == ".xlsx":
            workbook = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
            worksheet = workbook.active
            if worksheet.max_row and worksheet.max_row > MAX_ROWS + HEADER_SCAN_ROWS:
                workbook.close()
                raise ImportParseError(f"This workbook has more than {MAX_ROWS:,} rows. Split it into smaller files.")
            if worksheet.max_column and worksheet.max_column > MAX_COLUMNS:
                workbook.close()
                raise ImportParseError(f"This workbook has more than {MAX_COLUMNS} columns.")
            raw_rows = [list(row) for row in worksheet.iter_rows(values_only=True)]
            headers, rows = _clean_table(raw_rows)
            workbook.close()
            return ParsedStatement(headers, rows, "xlsx")

        import xlrd

        workbook = xlrd.open_workbook(file_contents=data, on_demand=True)
        sheet = workbook.sheet_by_index(0)
        if sheet.nrows > MAX_ROWS + HEADER_SCAN_ROWS:
            workbook.release_resources()
            raise ImportParseError(f"This workbook has more than {MAX_ROWS:,} rows. Split it into smaller files.")
        if sheet.ncols > MAX_COLUMNS:
            workbook.release_resources()
            raise ImportParseError(f"This workbook has more than {MAX_COLUMNS} columns.")
        raw_rows = []
        for row_index in range(sheet.nrows):
            values = []
            for column_index in range(sheet.ncols):
                cell = sheet.cell(row_index, column_index)
                if cell.ctype == xlrd.XL_CELL_DATE:
                    value = _cell_text(cell.value, date_mode=workbook.datemode)
                else:
                    value = _cell_text(cell.value)
                values.append(value)
            raw_rows.append(values)
        headers, rows = _clean_table(raw_rows)
        workbook.release_resources()
        return ParsedStatement(headers, rows, "xls")
    except ImportParseError:
        raise
    except Exception as exc:
        raise ImportParseError("This Excel workbook could not be read. Check that it is not password-protected.") from exc


def _split_pdf_columns(line: str) -> list[str]:
    cells = re.split(r"\s{2,}|\t+|\s\|\s", line.strip())
    while cells and not cells[0].strip():
        cells.pop(0)
    while cells and not cells[-1].strip():
        cells.pop()
    return [cell.strip() for cell in cells]


def _pdf_header(row: list[str]) -> bool:
    return _header_score(row) == 3


def parse_pdf(data: bytes) -> ParsedStatement:
    try:
        reader = PdfReader(io.BytesIO(data), strict=False)
        if reader.is_encrypted:
            try:
                if not reader.decrypt(""):
                    raise ImportParseError("This PDF is password-protected. Export an unlocked statement and retry.")
            except ImportParseError:
                raise
            except Exception:
                raise ImportParseError("This PDF is password-protected. Export an unlocked statement and retry.") from None
        if len(reader.pages) > 50:
            raise ImportParseError("This PDF has more than 50 pages. Split it into smaller files.")
        text = "\n".join(page.extract_text(extraction_mode="layout") or "" for page in reader.pages)
    except ImportParseError:
        raise
    except Exception as exc:
        raise ImportParseError("This PDF could not be opened. Try exporting it again from your bank.") from exc

    lines = [line.rstrip() for line in text.splitlines() if line.strip()]
    header_index = None
    headers: list[str] = []
    for index, line in enumerate(lines[:500]):
        cells = _split_pdf_columns(line)
        if _pdf_header(cells):
            header_index, headers = index, cells
            break
    if header_index is None:
        if not text.strip():
            raise ImportParseError(
                "No selectable text was found. Scanned/image-only PDFs need OCR; for now, export this statement as CSV or Excel."
            )
        raise ImportParseError(
            "I couldn't identify a transaction table with date, description, and amount headings in this PDF. Try a text-based bank statement PDF or export it as CSV/Excel."
        )

    date_index = next((i for i, value in enumerate(headers) if "date" in _normal(value)), 0)
    description_index = next(
        (
            i
            for i, value in enumerate(headers)
            if any(term in _normal(value) for term in ("description", "narration", "particulars", "transaction details", "remarks"))
        ),
        min(1, len(headers) - 1),
    )
    rows: list[list[str]] = []
    for line in lines[header_index + 1 :]:
        cells = _split_pdf_columns(line)
        if not cells:
            continue
        if _header_score(cells) >= 2:
            continue
        if len(cells) <= date_index or not re.search(r"\d", cells[date_index]):
            if rows and len(cells) == 1:
                rows[-1][description_index] = (rows[-1][description_index] + " " + cells[0]).strip()
            continue
        if len(cells) < len(headers):
            cells.extend([""] * (len(headers) - len(cells)))
        elif len(cells) > len(headers):
            extras = len(cells) - len(headers)
            cells[description_index] = " ".join(cells[description_index : description_index + extras + 1])
            del cells[description_index + 1 : description_index + extras + 1]
        rows.append(cells[: len(headers)])
        if len(rows) > MAX_ROWS:
            raise ImportParseError(f"This PDF has more than {MAX_ROWS:,} transaction rows. Split it into smaller files.")
    if not rows:
        raise ImportParseError("The PDF has headings but no transaction rows could be read.")
    if len(headers) > MAX_COLUMNS:
        raise ImportParseError(f"This PDF has too many columns. The limit is {MAX_COLUMNS}.")
    return ParsedStatement(headers, rows, "pdf")


def parse_statement(filename: str, data: bytes) -> ParsedStatement:
    extension = Path(filename).suffix.casefold()
    if extension == ".csv":
        return parse_csv(data)
    if extension in {".xlsx", ".xls"}:
        return parse_excel(data, extension)
    if extension == ".pdf":
        return parse_pdf(data)
    raise ImportParseError("Choose a PDF, CSV, or Excel file (.pdf, .csv, .xlsx, or .xls).")
