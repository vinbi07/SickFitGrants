import type { StatsSummary } from "../utils/grantHelpers";

interface StatsBarProps {
  stats: StatsSummary;
}

export function StatsBar({ stats }: StatsBarProps) {
  return (
    <div className="stats-bar">
      <div className="stat">
        <div className="stat-value white">{stats.total}</div>
        <div className="stat-label">Total Grants</div>
      </div>
      <div className="stat">
        <div className="stat-value green">{stats.applied}</div>
        <div className="stat-label">Applied</div>
      </div>
      <div className="stat">
        <div className="stat-value orange">{stats.pending}</div>
        <div className="stat-label">Pending / Todo</div>
      </div>
      <div className="stat">
        <div className="stat-value red">{stats.urgent}</div>
        <div className="stat-label">Due This Week</div>
      </div>
      <div className="stat">
        <div className="stat-value green">
          ${stats.potential.toLocaleString()}
        </div>
        <div className="stat-label">Potential Funding</div>
      </div>
    </div>
  );
}
