import type { AIGrantOpportunity } from "../types/grant";

interface AIGrantCardProps {
  grant: AIGrantOpportunity;
  onAdd: (grant: AIGrantOpportunity) => void;
  added?: boolean;
}

function formatDueDate(due: string): string {
  if (!due) return "Rolling";

  const parsed = new Date(`${due}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return due;

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
}

function getDueLabel(due: string): string {
  if (!due) return "No set deadline";

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const parsed = new Date(`${due}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return "Deadline listed";

  const days = Math.ceil((parsed.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (days < 0) return "Deadline may have passed";
  if (days === 0) return "Due today";
  if (days === 1) return "1 day left";
  return `${days} days left`;
}

export function AIGrantCard({ grant, onAdd, added = false }: AIGrantCardProps) {
  const fitColor =
    grant.fit_score >= 8
      ? "var(--green)"
      : grant.fit_score >= 6
        ? "var(--accent2)"
        : "var(--muted)";
  const fitLabel =
    grant.fit_score >= 8
      ? "Strong fit"
      : grant.fit_score >= 6
        ? "Good fit"
        : "Maybe";

  return (
    <div className="ai-grant-card">
      <div className="ai-grant-info">
        <h4>{grant.name}</h4>
        <p>{grant.fit_reason}</p>
        <div className="ai-grant-meta">
          <span className="tag">
            {grant.amount
              ? `$${Number(grant.amount).toLocaleString()}`
              : "Amount TBA"}
          </span>
          <span className="tag">{formatDueDate(grant.due)}</span>
          <span
            className="tag"
            style={{ color: fitColor, borderColor: fitColor }}
          >
            {fitLabel} ({grant.fit_score}/10)
          </span>
        </div>
        <div className="ai-grant-date-note">{getDueLabel(grant.due)}</div>
      </div>
      <div className="action-btns">
        {grant.link && (
          <a
            className="btn btn-outline btn-sm"
            href={grant.link}
            target="_blank"
            rel="noreferrer"
          >
            Open
          </a>
        )}
        <button
          className="btn btn-accent btn-sm"
          onClick={() => onAdd(grant)}
          disabled={added}
        >
          {added ? "Added" : "Add"}
        </button>
      </div>
    </div>
  );
}
