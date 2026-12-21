import type { TaskPriority } from '../types';

export function formatShortDate(dateStr: string | null): string {
  if (!dateStr) return 'No date';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function isOverdue(dateStr: string | null, isDone = false): boolean {
  if (!dateStr || isDone) return false;
  const today = new Date().toISOString().slice(0, 10);
  return dateStr < today;
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; colorClass: string; barClass: string; rank: number }
> = {
  urgent: {
    label: 'Urgent',
    colorClass: 'text-[#F87171]',
    barClass: 'bg-[#EF4444]',
    rank: 0,
  },
  high: {
    label: 'High',
    colorClass: 'text-[#FBBF24]',
    barClass: 'bg-[#F59E0B]',
    rank: 1,
  },
  medium: {
    label: 'Medium',
    colorClass: 'text-[#93C5FD]',
    barClass: 'bg-[#5B7CFA]',
    rank: 2,
  },
  low: {
    label: 'Low',
    colorClass: 'text-[#8C96AA]',
    barClass: 'bg-[#64748B]',
    rank: 3,
  },
};

export function isSafeLink(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}
