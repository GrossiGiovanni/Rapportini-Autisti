/**
 * Generazione CSV compatibile con Excel italiano:
 * separatore ";" e BOM UTF-8.
 */

function escapeCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[";\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsv(
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): string {
  const lines = [
    headers.map(escapeCell).join(";"),
    ...rows.map((row) => row.map(escapeCell).join(";")),
  ];
  // BOM UTF-8 per una corretta apertura in Excel
  return "﻿" + lines.join("\r\n");
}
