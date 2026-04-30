import { useEffect, useMemo, useState } from "react";
import { AIGrantCard } from "./AIGrantCard";
import type {
  AIGrantOpportunity,
  ScanJobProgress,
  SearchMode,
} from "../types/grant";

interface AIPanelProps {
  open: boolean;
  loading: boolean;
  statusMessage: string;
  progress: ScanJobProgress | null;
  opportunities: AIGrantOpportunity[];
  addedNames: Set<string>;
  onScan: (mode: SearchMode) => void;
  onStop: () => void;
  onAdd: (grant: AIGrantOpportunity) => void;
}

export function AIPanel({
  open,
  loading,
  statusMessage,
  progress,
  opportunities,
  addedNames,
  onScan,
  onStop,
  onAdd,
}: AIPanelProps) {
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [fitFilter, setFitFilter] = useState("all");
  const [dueFilter, setDueFilter] = useState("all");
  const [page, setPage] = useState(1);

  const pageSize = 8;

  const filteredOpportunities = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return opportunities.filter((grant) => {
      const searchableText = `${grant.name} ${grant.fit_reason}`.toLowerCase();
      const matchesQuery =
        !normalizedQuery || searchableText.includes(normalizedQuery);

      const matchesCategory =
        categoryFilter === "all" ||
        (categoryFilter === "women" &&
          /(women|woman|female|foundress|her )/.test(searchableText)) ||
        (categoryFilter === "veteran" &&
          /(veteran|military|service member)/.test(searchableText)) ||
        (categoryFilter === "healthtech" &&
          /(health|wellness|medical|medtech|wearable|biotech|diabetic|technology|tech)/.test(
            searchableText,
          )) ||
        (categoryFilter === "blackowned" &&
          /(black|african american|minority|bipoc|underrepresented)/.test(
            searchableText,
          ));

      const matchesFit =
        fitFilter === "all" ||
        (fitFilter === "strong" && grant.fit_score >= 8) ||
        (fitFilter === "good" && grant.fit_score >= 6) ||
        (fitFilter === "maybe" && grant.fit_score < 6);

      const matchesDue =
        dueFilter === "all" ||
        (dueFilter === "dated" && Boolean(grant.due)) ||
        (dueFilter === "rolling" && !grant.due) ||
        (dueFilter === "upcoming" &&
          Boolean(grant.due) &&
          !Number.isNaN(new Date(`${grant.due}T00:00:00`).getTime()) &&
          new Date(`${grant.due}T00:00:00`).getTime() >= today.getTime());

      return matchesQuery && matchesCategory && matchesFit && matchesDue;
    });
  }, [categoryFilter, dueFilter, fitFilter, opportunities, query]);

  const pageCount = Math.max(
    1,
    Math.ceil(filteredOpportunities.length / pageSize),
  );
  const pagedOpportunities = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredOpportunities.slice(start, start + pageSize);
  }, [filteredOpportunities, page]);

  useEffect(() => {
    setPage(1);
  }, [opportunities, query, categoryFilter, fitFilter, dueFilter]);

  useEffect(() => {
    if (page > pageCount) {
      setPage(pageCount);
    }
  }, [page, pageCount]);

  if (!open) return null;

  const progressPercent =
    progress && progress.totalSources > 0
      ? Math.max(
          4,
          Math.min(
            100,
            Math.round(
              (progress.completedSources / progress.totalSources) * 100,
            ),
          ),
        )
      : 12;

  return (
    <div className="ai-panel open">
      <h3>SickFit Grant Scraper</h3>
      <div className="ai-actions">
        <button
          className="btn btn-ai"
          onClick={() => onScan("all")}
          disabled={loading}
        >
          {loading ? "Agent scanning..." : "Scan All Sources"}
        </button>
      </div>
      {loading && (
        <div className="scan-progress" aria-live="polite" aria-busy="true">
          <div className="scan-progress-row">
            <div className="scan-progress-main">
              <span className="scan-spinner" aria-hidden="true" />
              <span>
                {progress
                  ? `Scanned ${progress.completedSources} of ${progress.totalSources} sources`
                  : "Scanning sources and scoring matches..."}
              </span>
            </div>
            <button className="btn btn-outline btn-sm" onClick={onStop}>
              Stop
            </button>
          </div>
          <div className="scan-progress-bar">
            <div
              className="scan-progress-fill determinate"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          {progress?.currentSourceName && (
            <div className="scan-progress-detail">
              Current: {progress.currentSourceName}
            </div>
          )}
        </div>
      )}
      {statusMessage && <div className="agent-status">{statusMessage}</div>}
      <div className="ai-results-toolbar">
        <input
          className="search-box ai-search-box"
          placeholder="Filter results by name or notes..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          className="filter"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="all">All Categories</option>
          <option value="women">Woman Owned</option>
          <option value="veteran">Veteran</option>
          <option value="healthtech">Health Tech</option>
          <option value="blackowned">Black Owned</option>
        </select>
        <select
          className="filter"
          value={fitFilter}
          onChange={(e) => setFitFilter(e.target.value)}
        >
          <option value="all">All Fit Scores</option>
          <option value="strong">Strong Fit (8-10)</option>
          <option value="good">Good Fit (6-10)</option>
          <option value="maybe">Maybe (1-5)</option>
        </select>
        <select
          className="filter"
          value={dueFilter}
          onChange={(e) => setDueFilter(e.target.value)}
        >
          <option value="all">All Deadlines</option>
          <option value="upcoming">Upcoming Only</option>
          <option value="dated">Has Deadline</option>
          <option value="rolling">Rolling / No Date</option>
        </select>
      </div>
      <div className="ai-results-summary">
        Showing{" "}
        {pagedOpportunities.length
          ? `${(page - 1) * pageSize + 1}-${(page - 1) * pageSize + pagedOpportunities.length}`
          : "0"}{" "}
        of {filteredOpportunities.length} results
      </div>
      <div className="ai-results">
        {pagedOpportunities.map((g) => (
          <AIGrantCard
            key={g.name + g.link}
            grant={g}
            onAdd={onAdd}
            added={addedNames.has(g.name.toLowerCase())}
          />
        ))}
        {!pagedOpportunities.length && !loading && (
          <div className="empty-state">No results match these filters yet.</div>
        )}
      </div>
      <div className="ai-pagination">
        <button
          className="btn btn-outline btn-sm"
          onClick={() => setPage((value) => Math.max(1, value - 1))}
          disabled={page === 1}
        >
          Previous
        </button>
        <div className="ai-pagination-label">
          Page {page} of {pageCount}
        </div>
        <button
          className="btn btn-outline btn-sm"
          onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
          disabled={page === pageCount}
        >
          Next
        </button>
      </div>
    </div>
  );
}
