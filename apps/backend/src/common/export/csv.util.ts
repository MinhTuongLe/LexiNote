export function toCsv(
  headers: readonly string[],
  rows: readonly Record<string, unknown>[],
): string {
  const lines = [
    headers.map((header) => escapeCsvValue(header)).join(','),
    ...rows.map((row) =>
      headers.map((header) => escapeCsvValue(row[header])).join(','),
    ),
  ];

  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

function escapeCsvValue(value: unknown): string {
  if (value === null || value === undefined) return '';

  let text: string;
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    text = String(value);
  } else if (typeof value === 'bigint') {
    text = value.toString();
  } else if (value instanceof Date) {
    text = value.toISOString();
  } else if (typeof value === 'object') {
    text =
      JSON.stringify(value, (_, nestedValue: unknown) =>
        typeof nestedValue === 'bigint' ? nestedValue.toString() : nestedValue,
      ) ?? '';
  } else if (typeof value === 'symbol') {
    text = value.description ?? '';
  } else {
    text = '';
  }

  // Neutralize CSV formula injection (=, +, -, @, tab, CR) on non-numeric values
  if (
    typeof value !== 'number' &&
    typeof value !== 'bigint' &&
    /^[=+\-@\t\r]/.test(text)
  ) {
    text = `'${text}`;
  }

  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
