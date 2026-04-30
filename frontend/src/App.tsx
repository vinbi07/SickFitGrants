import { useEffect, useMemo, useState } from "react";
import { AIPanel } from "./components/AIPanel";
import { GrantModal } from "./components/GrantModal";
import { GrantTable } from "./components/GrantTable";
import { StatsBar } from "./components/StatsBar";
import { seedGrants } from "./data/seedGrants";
import type {
  AIGrantOpportunity,
  Grant,
  ScanJobProgress,
  ScanJobResponse,
  SearchMode,
  SortMode,
} from "./types/grant";
import { exportGrantsCsv } from "./utils/exportCsv";
import { getFilteredAndSorted, getStats } from "./utils/grantHelpers";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "";
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";
const FUNCTIONS_BASE = SUPABASE_URL
  ? `${SUPABASE_URL.replace(/\/$/, "")}/functions/v1`
  : API_BASE;

async function apiFetch(path: string, init: RequestInit = {}) {
  if (!FUNCTIONS_BASE) {
    throw new Error(
      "Missing frontend env. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in frontend/.env, or set VITE_API_BASE_URL for the old backend.",
    );
  }

  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (SUPABASE_ANON_KEY) {
    headers.set("apikey", SUPABASE_ANON_KEY);
    headers.set("Authorization", `Bearer ${SUPABASE_ANON_KEY}`);
  }

  return fetch(`${FUNCTIONS_BASE}${path}`, {
    ...init,
    headers,
  });
}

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
  const [aiProgress, setAiProgress] = useState<ScanJobProgress | null>(null);
  const [aiJobId, setAiJobId] = useState("");
  const [aiWarningCount, setAiWarningCount] = useState(0);
  const [aiOpportunities, setAiOpportunities] = useState<AIGrantOpportunity[]>(
    [],
  );

  async function loadGrants() {
    setLoading(true);
    setError("");

    try {
      const response = await apiFetch("/grants");
      if (!response.ok) {
        throw new Error("Failed to load grants");
      }

      const data = (await response.json()) as GrantsResponse;
      if (data.grants.length > 0) {
        setGrants(data.grants);
        return;
      }

      const bootstrapResponse = await apiFetch("/grants/bootstrap", {
        method: "POST",
        body: JSON.stringify({ grants: seedGrants }),
      });

      if (!bootstrapResponse.ok) {
        throw new Error("Failed to bootstrap grants");
      }

      const bootstrapData = (await bootstrapResponse.json()) as GrantsResponse;
      setGrants(bootstrapData.grants);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      setError(
        message || "Could not load grants from the database.",
      );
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
      const response = await apiFetch(`/grants/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete grant");
      }

      setGrants((prev) => prev.filter((g) => g.id !== id));
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      setError(message || "Could not delete grant.");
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
      const response = await apiFetch(
        isEdit ? `/grants/${editingId}` : "/grants",
        {
          method: isEdit ? "PUT" : "POST",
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
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      setError(message || "Could not save grant.");
    }
  }

  async function runAISearch(mode: SearchMode) {
    setAiLoading(true);
    setAiStatus(
      "Scanning all configured grant sources. This can take a little bit.",
    );
    setAiProgress(null);
    setAiJobId("");
    setAiWarningCount(0);
    setAiOpportunities([]);

    try {
      const response = await apiFetch("/scan-grants", {
        method: "POST",
        body: JSON.stringify({
          mode,
          existingNames: grants.map((g) => g.name),
        }),
      });

      if (!response.ok) {
        throw new Error("Scan request failed");
      }

      const job = (await response.json()) as ScanJobResponse;
      setAiJobId(job.id);
      await pollScanJob(job.id);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (aiProgress?.completedSources) {
        setAiStatus(
          `Scan was interrupted after ${aiProgress.completedSources} of ${aiProgress.totalSources} sources.${message ? ` ${message}` : ""}`,
        );
      } else {
        setAiStatus(
          `Scan could not finish because the backend scan job was not reachable.${message ? ` ${message}` : ""}`,
        );
      }
    } finally {
      setAiLoading(false);
      setAiJobId("");
    }
  }

  async function pollScanJob(jobId: string) {
    let transientFailures = 0;

    while (true) {
      const response = await apiFetch(`/scan-grants/${jobId}`);
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error(
            "The scan job was no longer available. The backend may have restarted.",
          );
        }

        transientFailures += 1;
        if (transientFailures < 4) {
          await new Promise((resolve) => window.setTimeout(resolve, 900));
          continue;
        }

        throw new Error("Could not read scan progress from the backend.");
      }

      transientFailures = 0;
      const data = (await response.json()) as ScanJobResponse;
      setAiProgress(data.progress);
      setAiWarningCount(data.warnings.length);

      if (data.status === "running") {
        setAiStatus(
          data.progress.currentSourceName
            ? `Scanning ${data.progress.completedSources} of ${data.progress.totalSources}: ${data.progress.currentSourceName}${data.warnings.length ? ` (${data.warnings.length} source warnings so far)` : ""}`
            : `Scanning ${data.progress.completedSources} of ${data.progress.totalSources} sources...${data.warnings.length ? ` (${data.warnings.length} source warnings so far)` : ""}`,
        );
        await new Promise((resolve) => window.setTimeout(resolve, 700));
        continue;
      }

      const opportunities = (data.opportunities || [])
        .filter((g) => !addedNames.has(g.name.toLowerCase()))
        .sort((a, b) => (b.fit_score || 0) - (a.fit_score || 0));

      setAiOpportunities(opportunities);

      if (data.status === "completed") {
        setAiStatus(
          opportunities.length
            ? `Scan complete. Found ${opportunities.length} new opportunities after checking ${data.progress.completedSources} sources.${data.warnings.length ? ` ${data.warnings.length} sources had errors, but the scan continued.` : ""}`
            : `Scan complete. No new grants found after checking ${data.progress.completedSources} sources.${data.warnings.length ? ` ${data.warnings.length} sources had errors, but the scan continued.` : ""}`,
        );
      } else if (data.status === "stopped") {
        setAiStatus(
          `Scan stopped after ${data.progress.completedSources} of ${data.progress.totalSources} sources.${data.warnings.length ? ` ${data.warnings.length} sources had errors before stopping.` : ""}`,
        );
      } else {
        setAiStatus(
          data.error ||
            "Scan failed before the backend could finish the scan job.",
        );
      }

      return;
    }
  }

  async function stopAISearch() {
    if (!aiJobId) return;

    try {
      await apiFetch(`/scan-grants/${aiJobId}/stop`, {
        method: "POST",
      });
      setAiStatus("Stopping scan...");
    } catch (_error) {
      setAiStatus("Could not stop scan cleanly.");
    }
  }

  async function addAIGrant(g: AIGrantOpportunity) {
    try {
      const response = await apiFetch("/grants", {
        method: "POST",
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
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      setError(message || "Could not add AI grant.");
    }
  }

  return (
    <>
      <header>
        <div className="logo">
          <img src="/SickFitLogo.png" alt="SickFit" className="logo-image" />
          <span className="logo-sub">GRANT TRACKER</span>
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
          statusMessage={
            aiWarningCount
              ? `${aiStatus} Warning count: ${aiWarningCount}.`
              : aiStatus
          }
          progress={aiProgress}
          opportunities={aiOpportunities}
          addedNames={addedNames}
          onScan={runAISearch}
          onStop={stopAISearch}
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
