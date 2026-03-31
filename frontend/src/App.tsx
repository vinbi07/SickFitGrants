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

const STORAGE_KEY = "sickfit_grants";
const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

function App() {
  const [grants, setGrants] = useState<Grant[]>([]);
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

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      setGrants(JSON.parse(saved));
      return;
    }

    const seeded = seedGrants.map((g, i) => ({ ...g, id: Date.now() + i }));
    setGrants(seeded);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
  }, []);

  useEffect(() => {
    if (grants.length) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(grants));
    }
  }, [grants]);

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

  function handleDelete(id: number) {
    const ok = window.confirm("Remove this grant?");
    if (!ok) return;
    setGrants((prev) => prev.filter((g) => g.id !== id));
  }

  function handleEdit(id: number) {
    setEditingId(id);
    setModalOpen(true);
  }

  function handleSave(data: Omit<Grant, "id">) {
    setGrants((prev) => {
      if (editingId) {
        return prev.map((g) => (g.id === editingId ? { ...g, ...data } : g));
      }
      return [...prev, { ...data, id: Date.now() }];
    });
    setModalOpen(false);
    setEditingId(null);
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

  function addAIGrant(g: AIGrantOpportunity) {
    setGrants((prev) => [
      ...prev,
      {
        id: Date.now(),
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
      },
    ]);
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
