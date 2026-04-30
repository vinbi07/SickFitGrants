import grantSourcesData from '../../../data/grant-sources.json' with { type: 'json' };
import type { GrantSource, ScanGrantsRequest, ScrapedGrantOpportunity } from './types.ts';

function normalizeName(v: string): string {
  return v.toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
}

function sourceKindFromUrl(url: string): GrantSource['kind'] {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host === 'instagram.com' || host === 'www.instagram.com') return 'instagram';
  } catch {
    return 'generic';
  }

  return 'generic';
}

function displayNameFromUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./i, '');
    const path = parsed.pathname.replace(/\/+$/, '');

    if (!path || path === '/') return host;

    const tail = path.split('/').filter(Boolean).slice(-2).join(' / ');
    return `${host} - ${tail}`;
  } catch {
    return url;
  }
}

function buildGrantSources(extraSourceUrls: string[]): GrantSource[] {
  const base = (Array.isArray(grantSourcesData) ? grantSourcesData : []) as GrantSource[];
  const merged = [...base];
  const seenUrls = new Set(base.map((source) => source.url.toLowerCase()));

  for (const url of extraSourceUrls) {
    const normalizedUrl = url.trim();
    if (!normalizedUrl) continue;
    const key = normalizedUrl.toLowerCase();
    if (seenUrls.has(key)) continue;

    merged.push({
      name: displayNameFromUrl(normalizedUrl),
      url: normalizedUrl,
      kind: sourceKindFromUrl(normalizedUrl),
    });
    seenUrls.add(key);
  }

  return merged;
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
  text = text.replace(/^closing\s+[a-z]{3,9}\s+\d{1,2},\s*\d{4}\s*[â€¢\-â€“]\s*/i, '');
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
  const nums = matches.map((match) => Number(match[0].replace(/[$,\s]/g, ''))).filter((value) => Number.isFinite(value) && value > 0);
  return nums.length ? Math.max(...nums) : 0;
}

function extractDueIso(text: string): string {
  const patterns = [
    /\b(?:deadline|due|apply by|closes?|closing)\s*:?[\s\-]*([A-Za-z]+\s+\d{1,2},\s+20\d{2})\b/i,
    /\b([A-Za-z]+\s+\d{1,2},\s+20\d{2})\b/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match?.[1]) continue;
    const parsed = new Date(match[1]);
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

async function scrapeGenericGrantPage(input: ScanGrantsRequest, sourceUrl: string, sourceName: string): Promise<ScrapedGrantOpportunity[]> {
  const response = await fetch(sourceUrl, {
    headers: {
      'user-agent': 'Mozilla/5.0 (compatible; SickFitGrantsBot/1.0)',
      accept: 'text/html,application/xhtml+xml',
    },
  });

  if (!response.ok) throw new Error(`${sourceName} scrape failed: ${response.status} ${response.statusText}`);

  const html = await response.text();
  const existing = new Set(input.existingNames.map(normalizeName));
  const results: ScrapedGrantOpportunity[] = [];
  const seen = new Set<string>();
  const metaTitle = extractMetaContent(html, 'og:title');
  const metaDescription = extractMetaContent(html, 'description') || extractMetaContent(html, 'og:description');
  const jsonLdText = extractJsonLdText(html);
  const pageTitle = cleanText((metaTitle || html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || sourceName));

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
    if (!/(grant|fund|award|fellowship|contest|pitch|opportunity|challenge|program|competition)/i.test(combined) && !/\$/.test(combined)) continue;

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

function cleanTitle(raw: string): string {
  let title = raw;
  title = title.replace(/^closing\s+[a-z]{3,9}\s+\d{1,2},\s*\d{4}\s*[â€¢\-â€“]\s*\d{1,2}:\d{2}\s*(am|pm)\s*[a-z]{2,4}\s*/i, '');
  title = title.replace(/^closing\s+[a-z]{3,9}\s+\d{1,2},\s*\d{4}\s*/i, '');
  title = title.replace(/(\s{2,}|\sReady to\b|\sApply now\b|\sLearn more\b)[\s\S]*$/i, '');
  title = title.trim().replace(/\s+/g, ' ');
  if (title.length > 120) title = `${title.slice(0, 117).trim()}...`;
  return title;
}

async function scrapeHelloAliceGrants(input: ScanGrantsRequest): Promise<ScrapedGrantOpportunity[]> {
  const response = await fetch('https://helloalice.com/grants/', {
    headers: {
      'user-agent': 'Mozilla/5.0 (compatible; SickFitGrantsBot/1.0)',
      accept: 'text/html,application/xhtml+xml',
    },
  });

  if (!response.ok) throw new Error(`Hello Alice scrape failed: ${response.status} ${response.statusText}`);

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

  return results.sort((a, b) => b.fit_score - a.fit_score);
}

function filterByMode(mode: ScanGrantsRequest['mode'], opportunity: ScrapedGrantOpportunity): boolean {
  const t = `${opportunity.name} ${opportunity.fit_reason}`.toLowerCase();
  if (mode === 'all') return true;
  if (mode === 'women') return /(women|woman|female|foundress|her )/.test(t);
  if (mode === 'veteran') return /(veteran|military|service member)/.test(t);
  if (mode === 'healthtech') return /(health|wellness|medical|medtech|wearable|diabetic|technology|tech)/.test(t);
  return true;
}

interface ScanHooks {
  onSetup?: (progress: { totalSources: number }) => Promise<void> | void;
  onSourceStart?: (source: GrantSource) => Promise<void> | void;
  onSourceComplete?: (source: GrantSource) => Promise<void> | void;
  onSourceError?: (source: GrantSource, message: string) => Promise<void> | void;
  shouldStop?: () => Promise<boolean> | boolean;
}

export async function scanAllKnownGrants(input: ScanGrantsRequest, hooks: ScanHooks = {}): Promise<ScrapedGrantOpportunity[]> {
  const existing = new Set(input.existingNames.map(normalizeName));
  const results: ScrapedGrantOpportunity[] = [];
  const seen = new Set<string>();
  const envExtraSourceUrls = (Deno.env.get('EXTRA_GRANT_SOURCE_URLS') || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  const sources = buildGrantSources([...(input.extraSourceUrls || []), ...envExtraSourceUrls]);
  await hooks.onSetup?.({ totalSources: sources.length });

  for (const source of sources) {
    if (await hooks.shouldStop?.()) break;
    await hooks.onSourceStart?.(source);

    try {
      if (source.kind === 'instagram') {
        await hooks.onSourceComplete?.(source);
        continue;
      }

      const sourceResults = source.kind === 'helloalice'
        ? await scrapeHelloAliceGrants(input)
        : await scrapeGenericGrantPage(input, source.url, source.name);

      for (const opportunity of sourceResults) {
        const normalized = normalizeName(opportunity.name);
        if (existing.has(normalized) || seen.has(normalized)) continue;
        if (!filterByMode(input.mode, opportunity)) continue;
        results.push(opportunity);
        seen.add(normalized);
      }
    } catch (error) {
      await hooks.onSourceError?.(source, error instanceof Error ? error.message : String(error));
    }

    await hooks.onSourceComplete?.(source);
  }

  return results.sort((a, b) => b.fit_score - a.fit_score);
}
