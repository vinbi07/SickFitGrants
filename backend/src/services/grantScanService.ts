import type { ScanGrantsRequest } from '../validation/scanGrantsSchema.js';
import { knownGrantSources } from './knownGrantSources.js';
import { scrapeGenericGrantPage } from './genericGrantScraper.js';
import { scrapeHelloAliceGrants } from './helloAliceScraper.js';
import type { ScrapedGrantOpportunity } from './helloAliceScraper.js';

function normalizeName(v: string): string {
  return v.toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
}

function filterByMode(mode: ScanGrantsRequest['mode'], opportunity: ScrapedGrantOpportunity): boolean {
  const t = `${opportunity.name} ${opportunity.fit_reason}`.toLowerCase();
  if (mode === 'all') return true;
  if (mode === 'helloalice') return /hello alice|sickfit|grant|fund|award|program|competition/.test(t);
  if (mode === 'women') return /(women|woman|female|foundress|her )/.test(t);
  if (mode === 'veteran') return /(veteran|military|service member)/.test(t);
  if (mode === 'healthtech') return /(health|wellness|medical|medtech|wearable|diabetic|technology|tech)/.test(t);
  return true;
}

export async function scanAllKnownGrants(input: ScanGrantsRequest): Promise<ScrapedGrantOpportunity[]> {
  const existing = new Set(input.existingNames.map(normalizeName));
  const results: ScrapedGrantOpportunity[] = [];
  const seen = new Set<string>();

  for (const source of knownGrantSources) {
    try {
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
    }
  }

  return results.sort((a, b) => b.fit_score - a.fit_score).slice(0, 30);
}
