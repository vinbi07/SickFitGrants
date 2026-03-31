import { GoogleGenerativeAI } from '@google/generative-ai';
import type { ScanGrantsRequest } from '../validation/scanGrantsSchema.js';

export interface AIGrantOpportunity {
  name: string;
  amount: number;
  due: string;
  link: string;
  fit_score: number;
  fit_reason: string;
}

const SEARCH_HINTS: Record<ScanGrantsRequest['mode'], string> = {
  all: 'Search broad small-business and founder grant sources.',
  helloalice: 'Focus on Hello Alice and related opportunity pages.',
  women: 'Focus on women-owned founder grants currently open.',
  veteran: 'Focus on veteran-owned business grants currently open.',
  healthtech: 'Focus on health-tech, wearable, med-tech, and diabetic-care grants.',
};

function normalizeName(v: string): string {
  return v.toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
}

function normalizeDate(d: unknown): string {
  if (typeof d !== 'string') return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return '';
  return d;
}

function extractJsonArray(text: string): unknown[] {
  const cleaned = text.replace(/```json|```/gi, '').trim();
  try {
    const parsed = JSON.parse(cleaned);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    const match = cleaned.match(/\[[\s\S]*\]/);
    if (!match) return [];
    try {
      const parsed = JSON.parse(match[0]);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
}

function normalizeOpportunity(entry: unknown): AIGrantOpportunity | null {
  if (!entry || typeof entry !== 'object') return null;
  const raw = entry as Record<string, unknown>;
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (!name) return null;

  const amount = Number(raw.amount);
  const fitScore = Math.max(1, Math.min(10, Number(raw.fit_score) || 1));

  return {
    name,
    amount: Number.isFinite(amount) && amount > 0 ? amount : 0,
    due: normalizeDate(raw.due),
    link: typeof raw.link === 'string' ? raw.link.trim() : '',
    fit_score: fitScore,
    fit_reason: typeof raw.fit_reason === 'string' ? raw.fit_reason.trim() : '',
  };
}

export async function huntGrantsWithGemini(input: ScanGrantsRequest): Promise<AIGrantOpportunity[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY');
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: 'gemini-1.5-pro' });

  const prompt = `You are a grant research assistant for SickFit.

SickFit profile:
- Texas-based startup
- Veteran-owned, woman-owned, Black-owned
- Health-tech brand building smart socks for diabetic foot care and wellness
- Product category: performance/compression socks and wearable health-tech

Task:
- Find grants currently open in 2026 and relevant to this profile.
- ${SEARCH_HINTS[input.mode]}
- Exclude grants that are already tracked.
- Return ONLY valid JSON array, no markdown.

Output schema for each item:
{
  "name": string,
  "amount": number,
  "due": "YYYY-MM-DD" | "",
  "link": string,
  "fit_score": number,
  "fit_reason": string
}

Already tracked grants (exclude): ${input.existingNames.join(' | ')}`;

  const result = await model.generateContent(prompt);
  const text = result.response.text();
  const entries = extractJsonArray(text);

  const existing = new Set(input.existingNames.map(normalizeName));
  const out: AIGrantOpportunity[] = [];

  for (const entry of entries) {
    const normalized = normalizeOpportunity(entry);
    if (!normalized) continue;
    if (existing.has(normalizeName(normalized.name))) continue;
    out.push(normalized);
  }

  return out.sort((a, b) => b.fit_score - a.fit_score).slice(0, 20);
}
