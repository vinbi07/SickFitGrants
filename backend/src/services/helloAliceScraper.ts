import type { ScanGrantsRequest } from '../validation/scanGrantsSchema.js';

export interface ScrapedGrantOpportunity {
  name: string;
  amount: number;
  due: string;
  link: string;
  fit_score: number;
  fit_reason: string;
}

const HELLO_ALICE_GRANTS_URL = 'https://helloalice.com/grants/';

function normalizeName(v: string): string {
  return v.toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
}

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

function stripHtml(input: string): string {
  return decodeEntities(
    input
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  );
}

function cleanTitle(raw: string): string {
  let title = raw;

  // Remove leading status/date boilerplate often embedded in card links.
  title = title.replace(/^closing\s+[a-z]{3,9}\s+\d{1,2},\s*\d{4}\s*[•\-–]\s*\d{1,2}:\d{2}\s*(am|pm)\s*[a-z]{2,4}\s*/i, '');
  title = title.replace(/^closing\s+[a-z]{3,9}\s+\d{1,2},\s*\d{4}\s*/i, '');

  // Cut off long marketing copy after a likely title boundary.
  title = title.replace(/(\s{2,}|\sReady to\b|\sApply now\b|\sLearn more\b)[\s\S]*$/i, '');

  // Keep a concise title length for table display.
  title = title.trim().replace(/\s+/g, ' ');
  if (title.length > 120) {
    title = `${title.slice(0, 117).trim()}...`;
  }

  return title;
}

function extractAmount(text: string): number {
  const m = text.match(/\$\s?[\d,]+/);
  if (!m) return 0;
  const n = Number(m[0].replace(/[$,\s]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function extractDueIso(text: string): string {
  const monthPattern =
    /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})(?:,)?\s+(20\d{2})\b/i;
  const m = text.match(monthPattern);
  if (!m) return '';

  const parsed = new Date(`${m[1]} ${m[2]}, ${m[3]}`);
  if (Number.isNaN(parsed.getTime())) return '';

  const y = parsed.getFullYear();
  const mo = String(parsed.getMonth() + 1).padStart(2, '0');
  const d = String(parsed.getDate()).padStart(2, '0');
  return `${y}-${mo}-${d}`;
}

function modeRelevant(mode: ScanGrantsRequest['mode'], text: string): boolean {
  const t = text.toLowerCase();
  if (mode === 'helloalice' || mode === 'all') return true;
  if (mode === 'women') return /(women|woman|female|foundress)/.test(t);
  if (mode === 'veteran') return /(veteran|military|service member)/.test(t);
  if (mode === 'healthtech') return /(health|wellness|medical|medtech|wearable|biotech|diabetic|technology|tech)/.test(t);
  return true;
}

function fitForSickFit(mode: ScanGrantsRequest['mode'], text: string): { score: number; reason: string } {
  const t = text.toLowerCase();
  let score = 5;
  const reasons: string[] = [];

  if (/(women|woman|female)/.test(t)) {
    score += mode === 'women' ? 2 : 1;
    reasons.push('women-founder alignment');
  }
  if (/(veteran|military|service member)/.test(t)) {
    score += mode === 'veteran' ? 2 : 1;
    reasons.push('veteran alignment');
  }
  if (/(health|wellness|medical|medtech|wearable|diabetic|technology|tech)/.test(t)) {
    score += mode === 'healthtech' ? 2 : 1;
    reasons.push('health-tech relevance');
  }
  if (/(black|minority|bipoc|underrepresented)/.test(t)) {
    score += 1;
    reasons.push('underrepresented founder focus');
  }

  score = Math.max(1, Math.min(10, score));
  return {
    score,
    reason: reasons.length > 0 ? `Matched ${reasons.join(', ')}.` : 'General small business grant fit.',
  };
}

export async function scrapeHelloAliceGrants(input: ScanGrantsRequest): Promise<ScrapedGrantOpportunity[]> {
  const response = await fetch(HELLO_ALICE_GRANTS_URL, {
    headers: {
      'user-agent': 'Mozilla/5.0 (compatible; SickFitGrantsBot/1.0)',
      accept: 'text/html,application/xhtml+xml',
    },
  });

  if (!response.ok) {
    throw new Error(`Hello Alice scrape failed: ${response.status} ${response.statusText}`);
  }

  const html = await response.text();
  const existing = new Set(input.existingNames.map(normalizeName));
  const seen = new Set<string>();
  const results: ScrapedGrantOpportunity[] = [];

  const linkRegex = /<a[^>]*href=["']([^"']*\/grants\/[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;

  while ((match = linkRegex.exec(html)) !== null) {
    const hrefRaw = match[1] || '';
    const anchorInner = match[2] || '';
    const title = cleanTitle(stripHtml(anchorInner));

    if (!title || title.length < 4) continue;

    const normalizedTitle = normalizeName(title);
    if (seen.has(normalizedTitle) || existing.has(normalizedTitle)) continue;

    const link = hrefRaw.startsWith('http')
      ? hrefRaw
      : `https://helloalice.com${hrefRaw.startsWith('/') ? '' : '/'}${hrefRaw}`;

    const contextStart = Math.max(0, match.index - 500);
    const contextEnd = Math.min(html.length, match.index + 1200);
    const context = stripHtml(html.slice(contextStart, contextEnd));
    const combined = `${title} ${context}`;

    if (/\b(closed|ended|expired)\b/i.test(combined)) continue;
    if (!modeRelevant(input.mode, combined)) continue;

    const amount = extractAmount(combined);
    const due = extractDueIso(combined);
    const fit = fitForSickFit(input.mode, combined);

    results.push({
      name: title,
      amount,
      due,
      link,
      fit_score: fit.score,
      fit_reason: fit.reason,
    });

    seen.add(normalizedTitle);
  }

  return results.sort((a, b) => b.fit_score - a.fit_score).slice(0, 20);
}
