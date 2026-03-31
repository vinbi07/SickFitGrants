import type { Grant, SortMode } from "../types/grant";
import {
  fmtDate,
  getDaysLabel,
  getDueClass,
  getStatusMeta,
} from "../utils/grantHelpers";

interface GrantTableProps {
  grants: Grant[];
  query: string;
  statusFilter: string;
  sortMode: SortMode;
  onQueryChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onSortChange: (value: SortMode) => void;
  onEdit: (id: number) => void;
  onDelete: (id: number) => void;
  onExport: () => void;
}

export function GrantTable({
  grants,
  query,
  statusFilter,
  sortMode,
  onQueryChange,
  onStatusChange,
  onSortChange,
  onEdit,
  onDelete,
  onExport,
}: GrantTableProps) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return (
    <>
      <div className="toolbar">
        <input
          className="search-box"
          placeholder="Search grants..."
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
        />
        <select
          className="filter"
          value={statusFilter}
          onChange={(e) => onStatusChange(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="applied">Applied</option>
          <option value="pending">Pending</option>
          <option value="todo">To Do</option>
          <option value="won">Won</option>
          <option value="skip">Skip</option>
          <option value="recurring">Recurring</option>
        </select>
        <select
          className="filter"
          value={sortMode}
          onChange={(e) => onSortChange(e.target.value as SortMode)}
        >
          <option value="deadline">Sort: Deadline</option>
          <option value="amount">Sort: Amount</option>
          <option value="name">Sort: Name</option>
          <option value="status">Sort: Status</option>
        </select>
        <button className="btn btn-outline btn-sm" onClick={onExport}>
          Export CSV
        </button>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Grant</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Applied</th>
              <th>Due</th>
              <th>Timeline</th>
              <th>Login</th>
              <th>Notes</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {grants.map((g) => {
              const statusMeta = getStatusMeta(g.status);
              const days = getDaysLabel(g.due, today, g.status);
              const amount = g.amount
                ? `$${Number(g.amount).toLocaleString()}`
                : "—";
              const applied = g.applied ? fmtDate(g.applied) : "—";
              const due = g.due
                ? fmtDate(g.due)
                : g.status === "recurring"
                  ? "Recurring"
                  : "—";
              const login = g.user && g.user !== "N/A" ? g.user : "—";

              return (
                <tr key={g.id}>
                  <td>
                    <div className="grant-name">
                      {g.link ? (
                        <a href={g.link} target="_blank" rel="noreferrer">
                          {g.name}
                        </a>
                      ) : (
                        g.name
                      )}
                    </div>
                  </td>
                  <td>
                    <div className="amount">{amount}</div>
                  </td>
                  <td>
                    <span className={`badge ${statusMeta.cls}`}>
                      {statusMeta.label}
                    </span>
                  </td>
                  <td>
                    <div className="date-cell">{applied}</div>
                  </td>
                  <td>
                    <div className={`date-cell ${getDueClass(g.due, today)}`}>
                      {due}
                    </div>
                  </td>
                  <td>
                    <span className={`days-left ${days.cls}`}>
                      {days.label}
                    </span>
                  </td>
                  <td>
                    <div className="pw-cell">{login}</div>
                  </td>
                  <td>
                    <div className="notes-cell" title={g.notes || ""}>
                      {g.notes || "—"}
                    </div>
                  </td>
                  <td>
                    <div className="action-btns">
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => onEdit(g.id)}
                      >
                        Edit
                      </button>
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => onDelete(g.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {grants.length === 0 && (
          <div className="empty-state">
            <div className="icon">Search</div>
            <p>No grants match your search.</p>
          </div>
        )}
      </div>
    </>
  );
}
