/**
 * Shared client-side input sanitization & safe-output helpers.
 * Complements React's automatic text escaping and server-side validation.
 */

export function sanitizeText(input: string, maxLength = 140): string {
  return String(input ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeCode(input: string, maxLength = 40): string {
  return String(input ?? '')
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .trim()
    .slice(0, maxLength);
}

/**
 * Prevents spreadsheet formula injection (DDE/CSV injection) when exporting
 * user-supplied strings to CSV files opened in Excel or Google Sheets.
 */
export function sanitizeCsvCell(cell: string | number | boolean | null | undefined): string {
  if (cell === null || cell === undefined) return '';
  if (typeof cell === 'number' || typeof cell === 'boolean') return String(cell);
  const str = String(cell).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
