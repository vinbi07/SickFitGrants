import type { ScanGrantsRequest } from '../validation/scanGrantsSchema.js';
import type { ScrapedGrantOpportunity } from './helloAliceScraper.js';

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

function cleanText(raw: string): string {
  let text = stripHtml(raw).trim().replace(/\s+/g, ' ');
  text = text.replace(/^closing\s+[a-z]{3,9}\s+\d{1,2},\s*\d{4}\s*[•\-–]\s*/i, '');
  if (text.length > 140) text = `${text.slice(0, 137).trim()}...`;
  return text;
}

const IGNORE_TEXT = /^(home|login|log in|skip to content|skip to main content|skip to main|events|about|who we are|apply now|apply for the grant|apply for grant|learn more|view all|read more|personal|business grant|grant search|website accessibility|free trademark search|legal templates|instagram|facebook|linkedin|x|twitter|youtube)$/i;

function hasGrantSignal(text: string, href: string): boolean {
  return (
    /(grant|fund|award|fellowship|contest|pitch|opportunity|challenge|program|competition|accelerator|microgrant|micro grant)/i.test(text) ||
    /(grant|fund|award|fellowship|contest|pitch|opportunity|challenge|program|competition|accelerator)/i.test(href)
  );
}

function extractAmount(text: string): number {
  const matches = [...text.matchAll(/\$\s?[\d,]+/g)];
  const nums = matches
    .map((match) => Number(match[0].replace(/[$,\s]/g, '')))
    .filter((value) => Number.isFinite(value) && value > 0);
  return nums.length ? Math.max(...nums) : 0;
}

function extractDueIso(text: string): string {
  const patterns = [
    /\b(?:deadline|due|apply by|closes?|closing)\s*:?[\s\-]*([A-Za-z]+\s+\d{1,2},\s+20\d{2})\b/i,
    /\b([A-Za-z]+\s+\d{1,2},\s+20\d{2})\b/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match) continue;
    const matchedDate = match[1];
    if (!matchedDate) continue;
    const parsed = new Date(matchedDate);
    if (Number.isNaN(parsed.getTime())) continue;
    const y = parsed.getFullYear();
    const mo = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${mo}-${d}`;
  }

  return '';
}

function modeRelevant(mode: ScanGrantsRequest['mode'], text: string): boolean {
  const t = text.toLowerCase();
  if (mode === 'all') return true;
  if (mode === 'women') return /(women|woman|female|foundress)/.test(t);
  if (mode === 'veteran') return /(veteran|military|service member)/.test(t);
  if (mode === 'healthtech') return /(health|wellness|medical|medtech|wearable|biotech|diabetic|technology|tech)/.test(t);
  return true;
}

function fitForSickFit(mode: ScanGrantsRequest['mode'], text: string): { score: number; reason: string } {
  const t = text.toLowerCase();
  let score = 4;
  const reasons: string[] = [];

  if (/(women|woman|female)/.test(t)) {
    score += mode === 'women' ? 3 : 1;
    reasons.push('women-founder alignment');
  }
  if (/(veteran|military|service member)/.test(t)) {
    score += mode === 'veteran' ? 3 : 1;
    reasons.push('veteran alignment');
  }
  if (/(health|wellness|medical|medtech|wearable|diabetic|technology|tech)/.test(t)) {
    score += mode === 'healthtech' ? 3 : 1;
    reasons.push('health-tech relevance');
  }
  if (/(black|minority|bipoc|underrepresented)/.test(t)) {
    score += 1;
    reasons.push('underrepresented founder focus');
  }

  score = Math.max(1, Math.min(10, score));
  return {
    score,
    reason: reasons.length ? `Matched ${reasons.join(', ')}.` : 'General small business grant fit.',
  };
}

function absoluteUrl(baseUrl: string, href: string): string {
  try {
    return new URL(href, baseUrl).toString();
  } catch {
    return href;
  }
}

function extractMetaContent(html: string, key: string): string {
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const byProperty = html.match(new RegExp(`<meta[^>]*property=["']${escapedKey}["'][^>]*content=["']([^"']+)["']`, 'i'))?.[1];
  if (byProperty) return cleanText(byProperty);

  const byName = html.match(new RegExp(`<meta[^>]*name=["']${escapedKey}["'][^>]*content=["']([^"']+)["']`, 'i'))?.[1];
  return byName ? cleanText(byName) : '';
}

function extractJsonLdText(html: string): string {
  const matches = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const parts: string[] = [];

  for (const match of matches) {
    const raw = match[1]?.trim();
    if (!raw) continue;
    parts.push(raw);
    if (parts.length >= 3) break;
  }

  return parts.join(' ');
}

export async function scrapeGenericGrantPage(
  input: ScanGrantsRequest,
  sourceUrl: string,
  sourceName: string,
): Promise<ScrapedGrantOpportunity[]> {
  const response = await fetch(sourceUrl, {
    headers: {
      'user-agent': 'Mozilla/5.0 (compatible; SickFitGrantsBot/1.0)',
      accept: 'text/html,application/xhtml+xml',
    },
  });

  if (!response.ok) {
    throw new Error(`${sourceName} scrape failed: ${response.status} ${response.statusText}`);
  }

  const html = await response.text();
  const existing = new Set(input.existingNames.map(normalizeName));
  const results: ScrapedGrantOpportunity[] = [];
  const seen = new Set<string>();
  const metaTitle = extractMetaContent(html, 'og:title');
  const metaDescription = extractMetaContent(html, 'description') || extractMetaContent(html, 'og:description');
  const jsonLdText = extractJsonLdText(html);

  const pageTitle = cleanText(
    (metaTitle ||
      html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ||
      html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ||
      sourceName),
  );

  const candidateMatches = html.matchAll(/<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi);
  for (const match of candidateMatches) {
    const href = match[1] || '';
    const text = cleanText(match[2] || '');
    if (!text || text.length < 4) continue;
    if (IGNORE_TEXT.test(text)) continue;
    if (/^(mailto|tel|javascript):/i.test(href)) continue;
    if (!hasGrantSignal(text, href)) continue;
    const combined = `${pageTitle} ${metaDescription} ${text} ${stripHtml(html.slice(Math.max(0, match.index - 250), Math.min(html.length, match.index + 500)))} ${stripHtml(jsonLdText)}`;
    if (!modeRelevant(input.mode, combined)) continue;
    if (!/(grant|fund|award|fellowship|contest|pitch|opportunity|challenge|program|competition)/i.test(combined) && !/\$/.test(combined)) {
      continue;
    }

    const name = text.length > 120 ? `${text.slice(0, 117).trim()}...` : text;
    const normalized = normalizeName(name);
    if (existing.has(normalized) || seen.has(normalized)) continue;

    const amount = extractAmount(combined);
    const due = extractDueIso(combined);
    const fit = fitForSickFit(input.mode, combined);

    results.push({
      name,
      amount,
      due,
      link: absoluteUrl(sourceUrl, href),
      fit_score: fit.score,
      fit_reason: `${fit.reason} Source: ${sourceName}.`,
    });

    seen.add(normalized);
  }

  if (!results.length && modeRelevant(input.mode, pageTitle)) {
    const normalized = normalizeName(pageTitle);
    if (!existing.has(normalized)) {
      const fallbackText = `${pageTitle} ${metaDescription} ${stripHtml(jsonLdText)}`;
      const fit = fitForSickFit(input.mode, fallbackText);
      results.push({
        name: pageTitle,
        amount: extractAmount(`${html} ${jsonLdText}`),
        due: extractDueIso(`${html} ${jsonLdText}`),
        link: sourceUrl,
        fit_score: fit.score,
        fit_reason: `${fit.reason} Source: ${sourceName}.`,
      });
    }
  }

  return results.sort((a, b) => b.fit_score - a.fit_score);
}
