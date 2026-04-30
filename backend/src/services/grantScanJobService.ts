import { randomUUID } from 'node:crypto';
import { scanAllKnownGrants } from './grantScanService.js';
import type { ScrapedGrantOpportunity } from './helloAliceScraper.js';
import type { ScanGrantsRequest } from '../validation/scanGrantsSchema.js';

type ScanJobStatus = 'running' | 'completed' | 'failed' | 'stopped';

export interface ScanJobProgress {
  totalSources: number;
  completedSources: number;
  currentSourceName: string;
  stopRequested: boolean;
}

export interface ScanJobSnapshot {
  id: string;
  status: ScanJobStatus;
  progress: ScanJobProgress;
  opportunities: ScrapedGrantOpportunity[];
  warnings: Array<{ sourceName: string; message: string }>;
  error: string;
}

interface ScanJobState extends ScanJobSnapshot {
  startedAt: number;
}

const jobs = new Map<string, ScanJobState>();

function createEmptyProgress(): ScanJobProgress {
  return {
    totalSources: 0,
    completedSources: 0,
    currentSourceName: '',
    stopRequested: false,
  };
}

export function startGrantScanJob(input: ScanGrantsRequest): ScanJobSnapshot {
  const id = randomUUID();
  const job: ScanJobState = {
    id,
    status: 'running',
    progress: createEmptyProgress(),
    opportunities: [],
    warnings: [],
    error: '',
    startedAt: Date.now(),
  };

  jobs.set(id, job);

  void runJob(job, input);
  cleanupOldJobs();

  return snapshot(job);
}

export function getGrantScanJob(id: string): ScanJobSnapshot | null {
  const job = jobs.get(id);
  return job ? snapshot(job) : null;
}

export function stopGrantScanJob(id: string): ScanJobSnapshot | null {
  const job = jobs.get(id);
  if (!job) return null;

  job.progress.stopRequested = true;
  if (!job.progress.currentSourceName && job.status === 'running') {
    job.status = 'stopped';
  }

  return snapshot(job);
}

async function runJob(job: ScanJobState, input: ScanGrantsRequest) {
  try {
    const opportunities = await scanAllKnownGrants(input, {
      onSetup(progress) {
        job.progress.totalSources = progress.totalSources;
      },
      onSourceStart(source) {
        job.progress.currentSourceName = source.name;
      },
      onSourceComplete() {
        job.progress.completedSources += 1;
        job.progress.currentSourceName = '';
      },
      onSourceError(source, message) {
        job.warnings.push({ sourceName: source.name, message });
      },
      shouldStop() {
        return job.progress.stopRequested;
      },
    });

    job.opportunities = opportunities;
    job.status = job.progress.stopRequested ? 'stopped' : 'completed';
    job.progress.currentSourceName = '';
  } catch (error) {
    job.status = 'failed';
    job.progress.currentSourceName = '';
    job.error = error instanceof Error ? error.message : String(error);
  }
}

function snapshot(job: ScanJobState): ScanJobSnapshot {
  return {
    id: job.id,
    status: job.status,
    progress: { ...job.progress },
    opportunities: [...job.opportunities],
    warnings: [...job.warnings],
    error: job.error,
  };
}

function cleanupOldJobs() {
  const maxAgeMs = 1000 * 60 * 30;
  const now = Date.now();

  for (const [id, job] of jobs) {
    if (job.status === 'running') continue;
    if (now - job.startedAt > maxAgeMs) {
      jobs.delete(id);
    }
  }
}
