/** Small display helpers used across pages. */

export const pkr = (v: number | string | null | undefined) =>
  `PKR ${Number(v ?? 0).toLocaleString('en-PK', { maximumFractionDigits: 0 })}`;

export const num = (v: number | string | null | undefined, digits = 0) =>
  Number(v ?? 0).toLocaleString('en-PK', { maximumFractionDigits: digits });

export const compact = (v: number) =>
  v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M` : v >= 1000 ? `${Math.round(v / 1000)}k` : String(Math.round(v));

export function date(v?: string | Date | null) {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function dateTime(v?: string | Date | null) {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function timeAgo(v?: string | Date | null) {
  if (!v) return '';
  const s = Math.round((Date.now() - new Date(v).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

/** "in_transit" -> "In transit" */
export const label = (s?: string | null) => (s ? s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, ' ') : '—');

/** For <input type="date"> */
export const toInputDate = (v?: string | Date | null) => (v ? new Date(v).toISOString().slice(0, 10) : '');
/** For <input type="datetime-local"> in local time */
export function toInputDateTime(v?: string | Date | null) {
  if (!v) return '';
  const d = new Date(v);
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
}

export function daysLeftText(days?: number | null) {
  if (days === null || days === undefined) return '—';
  if (days < 0) return `Expired ${Math.abs(days)} d ago`;
  if (days === 0) return 'Expires today';
  return `${days} days left`;
}

export const monthLabel = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
};
