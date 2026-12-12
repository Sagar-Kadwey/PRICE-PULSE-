import { Language } from '../types/pricing';
import { sanitizeCsvCell } from './sanitize';

export function formatIndianNumber(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '0';
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatINR(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '₹0';
  const sign = value < 0 ? '-' : '';
  const absVal = Math.abs(value);
  return `${sign}₹${formatIndianNumber(absVal, decimals)}`;
}

export function formatSignedINR(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '₹0';
  if (value > 0) return `+₹${formatIndianNumber(value, decimals)}`;
  if (value < 0) return `-₹${formatIndianNumber(Math.abs(value), decimals)}`;
  return '₹0';
}

export function formatPct(value: number | null | undefined, decimals = 1, signed = false): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const rounded = Number(value.toFixed(decimals));
  const prefix = signed && rounded > 0 ? '+' : '';
  return `${prefix}${rounded.toFixed(decimals)}%`;
}

export function formatDurationSeconds(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return '—';
  if (seconds < 60) return `${Math.max(1, Math.round(seconds))}s`;
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

export function downloadCSV(filename: string, headers: string[], rows: (string | number | boolean | null | undefined)[][]): void {
  const escape = (cell: string | number | boolean | null | undefined) => {
    const str = sanitizeCsvCell(cell);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  const csvContent = [headers.map(escape).join(','), ...rows.map((row) => row.map(escape).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', safeFilename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function t(lang: Language, en: string, hi: string): string {
  return lang === 'hi' ? hi : en;
}

export const CATEGORY_ICONS: Record<string, string> = {
  'Honey & Sweeteners': '🍯',
  'Nuts & Dry Fruits': '🥜',
  'Cold-Pressed Oils': '🫒',
  'Organic Teas': '🍵',
  'Spices & Masalas': '🌶️',
  'Grains & Millets': '🌾',
  'Nut Butters': '🥣',
  'Superfoods & Seeds': '🌱',
  'Dairy & Ghee': '🧈',
  'Pulses & Lentils': '🫘',
  'Healthy Snacks': '🍪',
  'Beverages & Mixes': '🥤',
};

export function getProductInitials(name: string): string {
  const words = name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0 && !/^\d/.test(w));
  if (words.length === 0) return 'PP';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}
