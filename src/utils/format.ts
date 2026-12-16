import type { Timestamp } from 'firebase/firestore';

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateTime(ts: Timestamp | Date | null | undefined): string {
  if (!ts) return '—';
  const date = ts instanceof Date ? ts : ts.toDate();
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatTimeOnly(ts: Timestamp | Date): string {
  const date = ts instanceof Date ? ts : ts.toDate();
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatDateKey(ts: Timestamp | Date): string {
  const date = ts instanceof Date ? ts : ts.toDate();
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDayTab(dateKey: string): { weekday: string; dayNum: string; month: string } {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return {
    weekday: new Intl.DateTimeFormat('en-IN', { weekday: 'short' }).format(dt),
    dayNum: String(d).padStart(2, '0'),
    month: new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(dt),
  };
}

export function toDateTimeLocalInput(ts: Timestamp | Date): string {
  const date = ts instanceof Date ? ts : ts.toDate();
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export function isBeforeShowtime(showDateTime: Timestamp | Date): boolean {
  const date = showDateTime instanceof Date ? showDateTime : showDateTime.toDate();
  return Date.now() < date.getTime();
}

export function seatNumberToLabel(seatNumber: number, colsPerRow = 10): string {
  const rowIndex = Math.floor((seatNumber - 1) / colsPerRow);
  const colNumber = ((seatNumber - 1) % colsPerRow) + 1;
  const rowChar = String.fromCharCode(65 + rowIndex); // A, B, C...
  return `${rowChar}${colNumber}`;
}

export function generateFallbackReference(): string {
  const now = new Date();
  const y = now.getFullYear().toString();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const bytes = new Uint8Array(3);
  window.crypto.getRandomValues(bytes);
  const rand = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  return `MTB-${y}${m}${d}-${rand}`;
}
