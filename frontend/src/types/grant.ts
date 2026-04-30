export type GrantStatus = 'applied' | 'pending' | 'todo' | 'won' | 'skip' | 'recurring';

export interface Grant {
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

export type SortMode = 'deadline' | 'amount' | 'name' | 'status';
export type SearchMode = 'all' | 'women' | 'veteran' | 'healthtech';

export interface AIGrantOpportunity {
  name: string;
  amount: number;
  due: string;
  link: string;
  fit_score: number;
  fit_reason: string;
}

export interface ScanGrantsRequest {
  mode: SearchMode;
  existingNames: string[];
  extraSourceUrls?: string[];
}

export interface ScanGrantsResponse {
  opportunities: AIGrantOpportunity[];
}

export interface ScanJobProgress {
  totalSources: number;
  completedSources: number;
  currentSourceName: string;
  stopRequested: boolean;
}

export interface ScanJobResponse {
  id: string;
  status: 'running' | 'completed' | 'failed' | 'stopped';
  progress: ScanJobProgress;
  opportunities: AIGrantOpportunity[];
  warnings: Array<{ sourceName: string; message: string }>;
  error: string;
}
