const sanitizeCsvCell = (value: unknown): string => {
  if (value === null || value === undefined) return '""';
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
};

const getExtensionForMimeType = (mimeType: string): string => {
  const lower = mimeType.toLowerCase();
  if (lower.includes('json')) return 'json';
  if (lower.includes('plain')) return 'txt';
  return 'csv';
};

export const exportToCSV = (data: Record<string, unknown>[], filename: string) => {
  if (!data || data.length === 0) return;

  const keys = Object.keys(data[0]);
  const headers = keys.map(sanitizeCsvCell).join(',');
  const csv = [
    headers,
    ...data.map((row) => keys.map((key) => sanitizeCsvCell(row[key])).join(',')),
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);

  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}_${Date.now()}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const downloadTextFile = (
  content: string,
  filename: string,
  mimeType = 'text/csv;charset=utf-8;'
) => {
  const blob = new Blob([content], { type: mimeType });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  const ext = getExtensionForMimeType(mimeType);
  const hasExt = /\.[a-z0-9]+$/i.test(filename);
  const downloadName = hasExt ? filename : `${filename}_${Date.now()}.${ext}`;

  link.href = url;
  link.download = downloadName;
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
