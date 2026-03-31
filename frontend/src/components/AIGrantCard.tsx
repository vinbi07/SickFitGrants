import type { AIGrantOpportunity } from "../types/grant";

interface AIGrantCardProps {
  grant: AIGrantOpportunity;
  onAdd: (grant: AIGrantOpportunity) => void;
  added?: boolean;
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
          <span className="tag">{grant.due || "Rolling"}</span>
          <span
            className="tag"
            style={{ color: fitColor, borderColor: fitColor }}
          >
            {fitLabel} ({grant.fit_score}/10)
          </span>
        </div>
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
