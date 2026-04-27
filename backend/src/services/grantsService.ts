import type { GrantCreate, GrantRecord, GrantUpdate } from '../validation/grantSchema.js';
import { getSupabaseAdminClient } from './supabaseClient.js';

const TABLE = 'grants';

function normalizeString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function normalizeOptionalDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizeOptionalText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function toDbInput(input: GrantCreate | GrantUpdate): Record<string, unknown> {
  const dbInput: Record<string, unknown> = { ...input };
  if ('applied' in input) dbInput.applied_at = normalizeOptionalDate(input.applied);
  if ('due' in input) dbInput.due_at = normalizeOptionalDate(input.due);
  if ('announce' in input) dbInput.announced_at = normalizeOptionalDate(input.announce);
  if ('user' in input) dbInput.username = normalizeOptionalText(input.user);
  if ('pass' in input) dbInput.pass_encrypted = normalizeOptionalText(input.pass);
  if ('link' in input) dbInput.link = normalizeOptionalText(input.link);
  if ('notes' in input) dbInput.notes = normalizeOptionalText(input.notes);
  delete dbInput.applied;
  delete dbInput.due;
  delete dbInput.announce;
  delete dbInput.user;
  delete dbInput.pass;
  return dbInput;
}

function toRecord(row: Record<string, unknown>): GrantRecord {
  return {
    id: Number(row.id),
    name: normalizeString(row.name),
    amount: Number(row.amount) || 0,
    status: row.status as GrantRecord['status'],
    applied: normalizeString(row.applied_at),
    due: normalizeString(row.due_at),
    announce: normalizeString(row.announced_at),
    user: normalizeString(row.username),
    pass: normalizeString(row.pass_encrypted),
    link: normalizeString(row.link),
    notes: normalizeString(row.notes),
  };
}

export async function listGrants(): Promise<GrantRecord[]> {
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase.from(TABLE).select('*').order('id', { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return (data || []).map((row) => toRecord(row as Record<string, unknown>));
}

export async function createGrant(input: GrantCreate): Promise<GrantRecord> {
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase.from(TABLE).insert(toDbInput(input)).select('*').single();

  if (error) {
    throw new Error(error.message);
  }

  return toRecord(data as Record<string, unknown>);
}

export async function updateGrant(id: number, input: GrantUpdate): Promise<GrantRecord> {
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase.from(TABLE).update(toDbInput(input)).eq('id', id).select('*').single();

  if (error) {
    throw new Error(error.message);
  }

  return toRecord(data as Record<string, unknown>);
}

export async function deleteGrant(id: number): Promise<void> {
  const supabase = getSupabaseAdminClient();
  const { error } = await supabase.from(TABLE).delete().eq('id', id);

  if (error) {
    throw new Error(error.message);
  }
}

export async function bootstrapGrants(grants: GrantCreate[]): Promise<GrantRecord[]> {
  const existing = await listGrants();
  if (existing.length > 0) return existing;

  const supabase = getSupabaseAdminClient();
  const payload = grants.map((grant) => toDbInput(grant));
  const { data, error } = await supabase.from(TABLE).insert(payload).select('*').order('id', { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return (data || []).map((row) => toRecord(row as Record<string, unknown>));
}
