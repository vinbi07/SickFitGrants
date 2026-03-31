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
export type SearchMode = 'all' | 'helloalice' | 'women' | 'veteran' | 'healthtech';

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
}

export interface ScanGrantsResponse {
  opportunities: AIGrantOpportunity[];
}
