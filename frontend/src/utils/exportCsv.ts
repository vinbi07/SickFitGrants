import type { Grant } from '../types/grant';

export function exportGrantsCsv(grants: Grant[]): void {
  const headers = ['Name', 'Amount', 'Status', 'Date Applied', 'Due Date', 'Announcement', 'Username', 'Password', 'Link', 'Notes'];
  const rows = grants.map((g) => [
    `"${g.name}"`,
    g.amount,
    g.status,
    g.applied,
    g.due,
    g.announce,
    `"${g.user || ''}"`,
    `"${g.pass || ''}"`,
    `"${g.link || ''}"`,
    `"${(g.notes || '').replace(/"/g, "'")}"`,
  ]);

  const csv = [headers, ...rows].map((r) => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'SickFit_Grant_Tracker.csv';
  link.click();
}
