import { AIGrantCard } from "./AIGrantCard";
import type { AIGrantOpportunity, SearchMode } from "../types/grant";

interface AIPanelProps {
  open: boolean;
  loading: boolean;
  statusMessage: string;
  opportunities: AIGrantOpportunity[];
  addedNames: Set<string>;
  onScan: (mode: SearchMode) => void;
  onAdd: (grant: AIGrantOpportunity) => void;
}

export function AIPanel({
  open,
  loading,
  statusMessage,
  opportunities,
  addedNames,
  onScan,
  onAdd,
}: AIPanelProps) {
  if (!open) return null;

  return (
    <div className="ai-panel open">
      <h3>SickFit Grant Agent</h3>
      <p>
        Your AI agent scans for grants matching SickFit: veteran-owned,
        woman-owned, Black founder, Texas-based health-tech and smart sock
        innovation.
      </p>
      <div className="ai-actions">
        <button
          className="btn btn-ai"
          onClick={() => onScan("all")}
          disabled={loading}
        >
          {loading ? "Agent scanning..." : "Scan All Sources"}
        </button>
        <button
          className="btn btn-ai"
          onClick={() => onScan("helloalice")}
          disabled={loading}
        >
          Hello Alice
        </button>
        <button
          className="btn btn-ai"
          onClick={() => onScan("women")}
          disabled={loading}
        >
          Women-Owned
        </button>
        <button
          className="btn btn-ai"
          onClick={() => onScan("veteran")}
          disabled={loading}
        >
          Veteran
        </button>
        <button
          className="btn btn-ai"
          onClick={() => onScan("healthtech")}
          disabled={loading}
        >
          Health Tech
        </button>
      </div>
      {statusMessage && <div className="agent-status">{statusMessage}</div>}
      <div className="ai-results">
        {opportunities.map((g) => (
          <AIGrantCard
            key={g.name + g.link}
            grant={g}
            onAdd={onAdd}
            added={addedNames.has(g.name.toLowerCase())}
          />
        ))}
      </div>
    </div>
  );
}
