import ExcelJS from 'exceljs';

export const MAX_EXCEL_IMPORT_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_EXCEL_IMPORT_ROWS = 5000;

/**
 * Prevent spreadsheet formula injection on exported string cells.
 */
export function neutralizeExcelString(value: unknown): string {
  const s = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(s)) {
    return `'${s}`;
  }
  return s;
}

/**
 * Trigger browser download of an ExcelJS workbook as .xlsx.
 */
export async function downloadExcelWorkbook(
  workbook: ExcelJS.Workbook,
  filename: string
): Promise<void> {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Apply column widths (in character units) on an ExcelJS worksheet.
 */
export function applySheetColumnWidths(
  worksheet: ExcelJS.Worksheet,
  widths: number[]
): void {
  widths.forEach((width, idx) => {
    const col = worksheet.getColumn(idx + 1);
    col.width = width;
  });
}

/**
 * Append rows to a worksheet while neutralizing string cells against formula injection.
 */
export function appendSafeRows(
  worksheet: ExcelJS.Worksheet,
  rows: Array<Array<string | number | boolean | null | undefined>>
): void {
  for (const row of rows) {
    worksheet.addRow(
      row.map((cell) => {
        if (cell === null || cell === undefined) return '';
        if (typeof cell === 'string') return neutralizeExcelString(cell);
        return cell;
      })
    );
  }
}

/**
 * Safely extract a plain JS primitive from an ExcelJS cell value without evaluating formulas.
 */
function unwrapCellValue(val: ExcelJS.CellValue): unknown {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) return val;
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return val;
  }
  if (typeof val === 'object') {
    // RichText
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((part) => part.text ?? '').join('');
    }
    // Formula result (never evaluate, only read precomputed result)
    if ('result' in val && val.result !== undefined) {
      return unwrapCellValue(val.result as ExcelJS.CellValue);
    }
    // Hyperlink
    if ('text' in val && val.text !== undefined) {
      return String(val.text);
    }
    // Error cell
    if ('error' in val) {
      return '';
    }
  }
  return '';
}

/**
 * Minimal RFC-4180 CSV parser with row guard (no external parser required).
 */
export function parseCsvMatrix(text: string, maxRows = MAX_EXCEL_IMPORT_ROWS): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const cleaned = text.replace(/^\uFEFF/, '');

  // Auto-detect delimiter from first non-empty line (comma vs semicolon for ID locale)
  const firstLine = cleaned.split(/\r?\n/, 1)[0] ?? '';
  const semiCount = (firstLine.match(/;/g) || []).length;
  const commaCount = (firstLine.match(/,/g) || []).length;
  const delimiter = semiCount > commaCount ? ';' : ',';

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && cleaned[i + 1] === '\n') i += 1;
      row.push(field);
      field = '';
      if (row.some((c) => c.trim() !== '')) {
        rows.push(row);
        if (rows.length >= maxRows) break;
      }
      row = [];
    } else {
      field += ch;
    }
  }

  if (rows.length < maxRows && (field !== '' || row.length > 0)) {
    row.push(field);
    if (row.some((c) => c.trim() !== '')) {
      rows.push(row);
    }
  }

  return rows;
}

/**
 * Load a user-uploaded .xlsx or .csv file into a 2D array matrix using ExcelJS safely.
 */
export async function readSpreadsheetToMatrix(
  file: File,
  preferredSheetName?: string
): Promise<{ sheetName: string; matrix: unknown[][] }> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.xls') && !lower.endsWith('.xlsx')) {
    throw new Error(
      'Format .xls lama tidak lagi didukung demi keamanan. Simpan file sebagai .xlsx atau .csv lalu unggah ulang.'
    );
  }
  if (!lower.endsWith('.xlsx') && !lower.endsWith('.csv')) {
    throw new Error('Format file harus .xlsx atau .csv.');
  }
  if (file.size === 0) {
    throw new Error('File kosong.');
  }
  if (file.size > MAX_EXCEL_IMPORT_BYTES) {
    throw new Error('Ukuran file maksimal 5 MB.');
  }

  if (lower.endsWith('.csv')) {
    const text = await file.text();
    const matrix = parseCsvMatrix(text, MAX_EXCEL_IMPORT_ROWS);
    return { sheetName: 'CSV', matrix };
  }

  const buffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  if (workbook.worksheets.length === 0) {
    throw new Error('File spreadsheet tidak memiliki sheet data.');
  }

  const sheet =
    (preferredSheetName ? workbook.getWorksheet(preferredSheetName) : undefined) ??
    workbook.worksheets[0];

  const matrix: unknown[][] = [];
  let maxCols = 0;

  sheet.eachRow({ includeEmpty: false }, (row) => {
    if (matrix.length >= MAX_EXCEL_IMPORT_ROWS) return;
    const rawValues = row.values;
    if (!Array.isArray(rawValues)) return;
    // ExcelJS row.values is 1-indexed (index 0 is undefined)
    const cells: unknown[] = [];
    for (let c = 1; c < rawValues.length; c += 1) {
      cells.push(unwrapCellValue(rawValues[c] as ExcelJS.CellValue));
    }
    if (cells.length > maxCols) maxCols = cells.length;
    if (cells.some((v) => String(v ?? '').trim() !== '')) {
      matrix.push(cells);
    }
  });

  // Pad rows to uniform width
  for (const r of matrix) {
    while (r.length < maxCols) r.push('');
  }

  return { sheetName: sheet.name, matrix };
}
