import type { ScanGrantsRequest } from '../validation/scanGrantsSchema.js';
import { buildGrantSources } from './knownGrantSources.js';
import { readExtraGrantSourceUrlsFromFile } from './extraGrantSourceFile.js';
import { scrapeGenericGrantPage } from './genericGrantScraper.js';
import { scrapeHelloAliceGrants } from './helloAliceScraper.js';
import type { ScrapedGrantOpportunity } from './helloAliceScraper.js';
import type { GrantSource } from './knownGrantSources.js';

function normalizeName(v: string): string {
  return v.toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
}

interface ScanHooks {
  onSetup?: (progress: { totalSources: number }) => void;
  onSourceStart?: (source: GrantSource) => void;
  onSourceComplete?: (source: GrantSource) => void;
  onSourceError?: (source: GrantSource, message: string) => void;
  shouldStop?: () => boolean;
}

function filterByMode(mode: ScanGrantsRequest['mode'], opportunity: ScrapedGrantOpportunity): boolean {
  const t = `${opportunity.name} ${opportunity.fit_reason}`.toLowerCase();
  if (mode === 'all') return true;
  if (mode === 'women') return /(women|woman|female|foundress|her )/.test(t);
  if (mode === 'veteran') return /(veteran|military|service member)/.test(t);
  if (mode === 'healthtech') return /(health|wellness|medical|medtech|wearable|diabetic|technology|tech)/.test(t);
  return true;
}

export async function scanAllKnownGrants(input: ScanGrantsRequest, hooks: ScanHooks = {}): Promise<ScrapedGrantOpportunity[]> {
  const existing = new Set(input.existingNames.map(normalizeName));
  const results: ScrapedGrantOpportunity[] = [];
  const seen = new Set<string>();
  const fileExtraSourceUrls = readExtraGrantSourceUrlsFromFile();
  const envExtraSourceUrls = (process.env.EXTRA_GRANT_SOURCE_URLS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  const sources = buildGrantSources([
    ...fileExtraSourceUrls,
    ...envExtraSourceUrls,
    ...input.extraSourceUrls,
  ]);
  hooks.onSetup?.({ totalSources: sources.length });

  for (const source of sources) {
    if (hooks.shouldStop?.()) break;

    hooks.onSourceStart?.(source);
    try {
      if (source.kind === 'instagram') {
        console.warn(`Skipping unsupported Instagram source: ${source.url}`);
        hooks.onSourceComplete?.(source);
        continue;
      }

      const sourceResults =
        source.kind === 'helloalice'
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
      console.error(`Grant scrape failed for ${source.name}:`, error);
      hooks.onSourceError?.(
        source,
        error instanceof Error ? error.message : String(error),
      );
    }

    hooks.onSourceComplete?.(source);
  }

  return results.sort((a, b) => b.fit_score - a.fit_score);
}
