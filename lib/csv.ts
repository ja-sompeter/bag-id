export function toCsv(rows: Array<Array<string | number | null | undefined>>): string {
  const body = rows
    .map((row) =>
      row
        .map((cell) => {
          const text = cell === null || cell === undefined ? "" : String(cell);
          // Spreadsheet formula injection: only prefix strings, not negative numbers.
          const value =
            typeof cell === "string" && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
          return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
        })
        .join(","),
    )
    .join("\r\n");

  // BOM keeps diacritics readable when opened in Excel.
  return `\uFEFF${body}\r\n`;
}
