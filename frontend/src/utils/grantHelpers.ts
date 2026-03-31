import type { Grant, GrantStatus, SortMode } from '../types/grant';

export interface StatsSummary {
  total: number;
  applied: number;
  pending: number;
  urgent: number;
  potential: number;
}

export function fmtDate(d: string): string {
  if (!d) return '—';
  const parts = d.split('-');
  if (parts.length !== 3) return '—';
  return `${parts[1]}/${parts[2]}/${parts[0].slice(2)}`;
}

export function getDaysLeft(due: string, today: Date): number | null {
  if (!due) return null;
  const d = new Date(due);
  d.setHours(0, 0, 0, 0);
  return Math.ceil((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function getDueClass(due: string, today: Date): '' | 'urgent' | 'soon' {
  if (!due) return '';
  const days = getDaysLeft(due, today);
  if (days === null || days < 0) return '';
  if (days <= 3) return 'urgent';
  if (days <= 14) return 'soon';
  return '';
}

export function getDaysLabel(due: string, today: Date, status: GrantStatus): { label: string; cls: 'urgent' | 'soon' | 'ok' | 'past' | '' } {
  if (status === 'recurring') return { label: '∞ Recurring', cls: 'ok' };
  if (!due) return { label: '—', cls: '' };

  const days = getDaysLeft(due, today);
  if (days === null) return { label: '—', cls: '' };
  if (days < 0) return { label: 'Closed', cls: 'past' };
  if (days === 0) return { label: 'TODAY', cls: 'urgent' };
  if (days <= 3) return { label: `${days}d left`, cls: 'urgent' };
  if (days <= 14) return { label: `${days}d left`, cls: 'soon' };
  return { label: `${days}d left`, cls: 'ok' };
}

export function getStats(grants: Grant[]): StatsSummary {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const weekOut = new Date(today);
  weekOut.setDate(weekOut.getDate() + 7);

  let applied = 0;
  let pending = 0;
  let urgent = 0;
  let potential = 0;

  for (const g of grants) {
    if (g.status === 'applied' || g.status === 'won') applied += 1;
    if (g.status === 'pending' || g.status === 'todo') pending += 1;
    if (g.due) {
      const d = new Date(g.due);
      d.setHours(0, 0, 0, 0);
      if (d >= today && d <= weekOut) urgent += 1;
    }
    if (g.amount) potential += Number(g.amount);
  }

  return {
    total: grants.length,
    applied,
    pending,
    urgent,
    potential,
  };
}

export function getFilteredAndSorted(grants: Grant[], query: string, statusFilter: string, sortMode: SortMode): Grant[] {
  const q = query.toLowerCase().trim();
  const filtered = grants.filter((g) => {
    const matchQ = !q || g.name.toLowerCase().includes(q) || (g.notes || '').toLowerCase().includes(q);
    const matchS = !statusFilter || g.status === statusFilter;
    return matchQ && matchS;
  });

  filtered.sort((a, b) => {
    if (sortMode === 'amount') return (b.amount || 0) - (a.amount || 0);
    if (sortMode === 'name') return a.name.localeCompare(b.name);
    if (sortMode === 'status') return a.status.localeCompare(b.status);
    const da = a.due ? new Date(a.due) : new Date('9999-12-31');
    const db = b.due ? new Date(b.due) : new Date('9999-12-31');
    return da.getTime() - db.getTime();
  });

  return filtered;
}

export function getStatusMeta(status: GrantStatus): { cls: string; label: string } {
  const map: Record<GrantStatus, { cls: string; label: string }> = {
    applied: { cls: 'badge-applied', label: 'Applied' },
    pending: { cls: 'badge-pending', label: 'Pending' },
    todo: { cls: 'badge-todo', label: 'To Do' },
    won: { cls: 'badge-won', label: 'Won' },
    skip: { cls: 'badge-skip', label: 'Skip' },
    recurring: { cls: 'badge-recurring', label: 'Recurring' },
  };
  return map[status];
}
