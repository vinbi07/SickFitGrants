import { useEffect, useMemo, useState } from "react";
import { AIPanel } from "./components/AIPanel";
import { GrantModal } from "./components/GrantModal";
import { GrantTable } from "./components/GrantTable";
import { StatsBar } from "./components/StatsBar";
import { seedGrants } from "./data/seedGrants";
import type {
  AIGrantOpportunity,
  Grant,
  ScanGrantsResponse,
  SearchMode,
  SortMode,
} from "./types/grant";
import { exportGrantsCsv } from "./utils/exportCsv";
import { getFilteredAndSorted, getStats } from "./utils/grantHelpers";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

type GrantsResponse = { grants: Grant[] };
type GrantResponse = { grant: Grant };

function App() {
  const [grants, setGrants] = useState<Grant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("deadline");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiStatus, setAiStatus] = useState("");
  const [aiOpportunities, setAiOpportunities] = useState<AIGrantOpportunity[]>(
    [],
  );

  async function loadGrants() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_BASE}/api/grants`);
      if (!response.ok) {
        throw new Error("Failed to load grants");
      }

      const data = (await response.json()) as GrantsResponse;
      if (data.grants.length > 0) {
        setGrants(data.grants);
        return;
      }

      const bootstrapResponse = await fetch(
        `${API_BASE}/api/grants/bootstrap`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ grants: seedGrants }),
        },
      );

      if (!bootstrapResponse.ok) {
        throw new Error("Failed to bootstrap grants");
      }

      const bootstrapData = (await bootstrapResponse.json()) as GrantsResponse;
      setGrants(bootstrapData.grants);
    } catch (_error) {
      setError("Could not load grants from the database.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadGrants();
  }, []);

  const stats = useMemo(() => getStats(grants), [grants]);
  const filtered = useMemo(
    () => getFilteredAndSorted(grants, query, statusFilter, sortMode),
    [grants, query, statusFilter, sortMode],
  );
  const editingGrant = useMemo(
    () => grants.find((g) => g.id === editingId) ?? null,
    [grants, editingId],
  );
  const addedNames = useMemo(
    () => new Set(grants.map((g) => g.name.toLowerCase())),
    [grants],
  );

  async function handleDelete(id: number) {
    const ok = window.confirm("Remove this grant?");
    if (!ok) return;

    try {
      const response = await fetch(`${API_BASE}/api/grants/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete grant");
      }

      setGrants((prev) => prev.filter((g) => g.id !== id));
    } catch (_error) {
      setError("Could not delete grant.");
    }
  }

  function handleEdit(id: number) {
    setEditingId(id);
    setModalOpen(true);
  }

  async function handleSave(data: Omit<Grant, "id">) {
    setError("");

    try {
      const isEdit = editingId !== null;
      const response = await fetch(
        isEdit
          ? `${API_BASE}/api/grants/${editingId}`
          : `${API_BASE}/api/grants`,
        {
          method: isEdit ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        },
      );

      if (!response.ok) {
        throw new Error("Failed to save grant");
      }

      const payload = (await response.json()) as GrantResponse;
      setGrants((prev) => {
        if (isEdit) {
          return prev.map((g) => (g.id === editingId ? payload.grant : g));
        }
        return [...prev, payload.grant];
      });
      setModalOpen(false);
      setEditingId(null);
    } catch (_error) {
      setError("Could not save grant.");
    }
  }

  async function runAISearch(mode: SearchMode) {
    setAiLoading(true);
    setAiStatus("Agent scanning...");
    setAiOpportunities([]);

    try {
      const response = await fetch(`${API_BASE}/api/scan-grants`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          existingNames: grants.map((g) => g.name),
        }),
      });

      if (!response.ok) {
        throw new Error("Scan request failed");
      }

      const data = (await response.json()) as ScanGrantsResponse;
      const opportunities = (data.opportunities || [])
        .filter((g) => !addedNames.has(g.name.toLowerCase()))
        .sort((a, b) => (b.fit_score || 0) - (a.fit_score || 0));

      setAiOpportunities(opportunities);
      setAiStatus(
        opportunities.length
          ? `Scan complete. Found ${opportunities.length} new opportunities.`
          : "Scan complete. No new grants found this round.",
      );
    } catch (_error) {
      setAiStatus("Scan failed. Check backend connection and API key.");
    } finally {
      setAiLoading(false);
    }
  }

  async function addAIGrant(g: AIGrantOpportunity) {
    try {
      const response = await fetch(`${API_BASE}/api/grants`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: g.name,
          amount: Number(g.amount) || 0,
          status: "todo",
          applied: "",
          due: g.due || "",
          announce: "",
          user: "",
          pass: "",
          link: g.link || "",
          notes: g.fit_reason || "",
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to add AI grant");
      }

      const payload = (await response.json()) as GrantResponse;
      setGrants((prev) => [...prev, payload.grant]);
    } catch (_error) {
      setError("Could not add AI grant.");
    }
  }

  return (
    <>
      <header>
        <div className="logo">
          SICK<span>FIT</span> <span className="logo-sub">GRANT TRACKER</span>
        </div>
        <div className="header-right">
          <button className="btn btn-ai" onClick={() => setAiOpen((v) => !v)}>
            Find New Grants
          </button>
          <button
            className="btn btn-accent"
            onClick={() => {
              setEditingId(null);
              setModalOpen(true);
            }}
          >
            Add Grant
          </button>
        </div>
      </header>

      <StatsBar stats={stats} />

      <main>
        {error && (
          <div className="agent-status" style={{ color: "var(--red)" }}>
            {error}
          </div>
        )}
        {loading && (
          <div className="agent-status">Loading grants from Supabase...</div>
        )}
        <AIPanel
          open={aiOpen}
          loading={aiLoading}
          statusMessage={aiStatus}
          opportunities={aiOpportunities}
          addedNames={addedNames}
          onScan={runAISearch}
          onAdd={addAIGrant}
        />

        <GrantTable
          grants={filtered}
          query={query}
          statusFilter={statusFilter}
          sortMode={sortMode}
          onQueryChange={setQuery}
          onStatusChange={setStatusFilter}
          onSortChange={setSortMode}
          onEdit={handleEdit}
          onDelete={handleDelete}
          onExport={() => exportGrantsCsv(grants)}
        />
      </main>

      <GrantModal
        open={modalOpen}
        initialGrant={editingGrant}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />
    </>
  );
}

export default App;
