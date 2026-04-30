import { getSupabaseAdminClient } from '../_shared/client.ts';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { scanAllKnownGrants } from '../_shared/scan.ts';
import type { ScanGrantsRequest, ScanJobSnapshot, ScanJobWarning } from '../_shared/types.ts';
import { scanGrantsRequestSchema } from '../_shared/validation.ts';

const TABLE = 'scan_jobs';

function routeParts(req: Request): string[] {
  const segments = new URL(req.url).pathname.split('/').filter(Boolean);
  const idx = segments.indexOf('scan-grants');
  return idx >= 0 ? segments.slice(idx + 1) : [];
}

function snapshotFromRow(row: Record<string, unknown>): ScanJobSnapshot {
  return {
    id: String(row.id),
    status: String(row.status) as ScanJobSnapshot['status'],
    progress: {
      totalSources: Number(row.progress_total_sources) || 0,
      completedSources: Number(row.progress_completed_sources) || 0,
      currentSourceName: typeof row.progress_current_source_name === 'string' ? row.progress_current_source_name : '',
      stopRequested: Boolean(row.stop_requested),
    },
    opportunities: Array.isArray(row.opportunities) ? row.opportunities as ScanJobSnapshot['opportunities'] : [],
    warnings: Array.isArray(row.warnings) ? row.warnings as ScanJobWarning[] : [],
    error: typeof row.error === 'string' ? row.error : '',
  };
}

async function getJobRow(id: string) {
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase.from(TABLE).select('*').eq('id', id).single();
  if (error) throw new Error(error.message);
  return data as Record<string, unknown>;
}

async function updateJob(id: string, values: Record<string, unknown>) {
  const supabase = getSupabaseAdminClient();
  const { error } = await supabase.from(TABLE).update(values).eq('id', id);
  if (error) throw new Error(error.message);
}

async function isStopRequested(id: string): Promise<boolean> {
  const row = await getJobRow(id);
  return Boolean(row.stop_requested);
}

async function appendWarning(id: string, warning: ScanJobWarning) {
  const row = await getJobRow(id);
  const warnings = Array.isArray(row.warnings) ? [...(row.warnings as ScanJobWarning[]), warning] : [warning];
  await updateJob(id, { warnings, updated_at: new Date().toISOString() });
}

async function runScanJob(id: string, input: ScanGrantsRequest) {
  try {
    const opportunities = await scanAllKnownGrants(input, {
      async onSetup(progress) {
        await updateJob(id, {
          progress_total_sources: progress.totalSources,
          updated_at: new Date().toISOString(),
        });
      },
      async onSourceStart(source) {
        await updateJob(id, {
          progress_current_source_name: source.name,
          updated_at: new Date().toISOString(),
        });
      },
      async onSourceComplete() {
        const row = await getJobRow(id);
        await updateJob(id, {
          progress_completed_sources: (Number(row.progress_completed_sources) || 0) + 1,
          progress_current_source_name: '',
          updated_at: new Date().toISOString(),
        });
      },
      async onSourceError(source, message) {
        await appendWarning(id, { sourceName: source.name, message });
      },
      async shouldStop() {
        return await isStopRequested(id);
      },
    });

    const stopRequested = await isStopRequested(id);
    await updateJob(id, {
      status: stopRequested ? 'stopped' : 'completed',
      opportunities,
      progress_current_source_name: '',
      updated_at: new Date().toISOString(),
    });
  } catch (error) {
    await updateJob(id, {
      status: 'failed',
      error: error instanceof Error ? error.message : String(error),
      progress_current_source_name: '',
      updated_at: new Date().toISOString(),
    });
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const parts = routeParts(req);
  const supabase = getSupabaseAdminClient();

  try {
    if (req.method === 'POST' && parts.length === 0) {
      const parsed = scanGrantsRequestSchema.safeParse(await req.json());
      if (!parsed.success) return jsonResponse({ error: 'Invalid request payload.' }, 400);

      const { data, error } = await supabase
        .from(TABLE)
        .insert({
          status: 'running',
          progress_total_sources: 0,
          progress_completed_sources: 0,
          progress_current_source_name: '',
          stop_requested: false,
          opportunities: [],
          warnings: [],
          error: '',
        })
        .select('*')
        .single();

      if (error) throw new Error(error.message);

      const snapshot = snapshotFromRow(data as Record<string, unknown>);
      EdgeRuntime.waitUntil(runScanJob(snapshot.id, parsed.data));
      return jsonResponse(snapshot, 202);
    }

    if (req.method === 'GET' && parts.length === 1) {
      const row = await getJobRow(parts[0]);
      return jsonResponse(snapshotFromRow(row));
    }

    if (req.method === 'POST' && parts.length === 2 && parts[1] === 'stop') {
      await updateJob(parts[0], {
        stop_requested: true,
        updated_at: new Date().toISOString(),
      });
      const row = await getJobRow(parts[0]);
      return jsonResponse(snapshotFromRow(row));
    }

    return jsonResponse({ error: 'Not found.' }, 404);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/PGRST116|No rows/i.test(message)) {
      return jsonResponse({ error: 'Scan job not found.' }, 404);
    }
    return jsonResponse({ error: message }, 500);
  }
});
