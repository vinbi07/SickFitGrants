export type GrantStatus = 'applied' | 'pending' | 'todo' | 'won' | 'skip' | 'recurring';

export interface GrantRecord {
  id: number;
  name: string;
  amount: number;
  status: GrantStatus;
  applied: string;
  due: string;
  announce: string;
  user: string;
  pass: string;
  link: string;
  notes: string;
}

export interface GrantCreate {
  name: string;
  amount: number;
  status: GrantStatus;
  applied: string;
  due: string;
  announce: string;
  user: string;
  pass: string;
  link: string;
  notes: string;
}

export type GrantUpdate = Partial<GrantCreate>;

export type SearchMode = 'all' | 'women' | 'veteran' | 'healthtech';

export interface ScanGrantsRequest {
  mode: SearchMode;
  existingNames: string[];
  extraSourceUrls?: string[];
}

export interface ScrapedGrantOpportunity {
  name: string;
  amount: number;
  due: string;
  link: string;
  fit_score: number;
  fit_reason: string;
}

export interface GrantSource {
  name: string;
  url: string;
  kind: 'helloalice' | 'generic' | 'instagram';
}

export interface ScanJobProgress {
  totalSources: number;
  completedSources: number;
  currentSourceName: string;
  stopRequested: boolean;
}

export interface ScanJobWarning {
  sourceName: string;
  message: string;
}

export interface ScanJobSnapshot {
  id: string;
  status: 'running' | 'completed' | 'failed' | 'stopped';
  progress: ScanJobProgress;
  opportunities: ScrapedGrantOpportunity[];
  warnings: ScanJobWarning[];
  error: string;
}
