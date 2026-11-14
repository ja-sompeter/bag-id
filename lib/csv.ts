export function toCsv(rows: Array<Array<string | number | null | undefined>>): string {
  const body = rows
    .map((row) =>
      row
        .map((cell) => {
          const value = cell === null || cell === undefined ? "" : String(cell);
          return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
        })
        .join(","),
    )
    .join("\r\n");

  // BOM keeps diacritics readable when opened in Excel.
  return `\uFEFF${body}\r\n`;
}
