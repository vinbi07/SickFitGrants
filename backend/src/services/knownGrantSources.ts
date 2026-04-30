import grantSourcesData from '../../data/grant-sources.json' with { type: 'json' };

export interface GrantSource {
  name: string;
  url: string;
  kind: 'helloalice' | 'generic' | 'instagram';
}

function isGrantSource(value: unknown): value is GrantSource {
  if (!value || typeof value !== 'object') return false;

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.name === 'string' &&
    typeof candidate.url === 'string' &&
    (candidate.kind === 'helloalice' || candidate.kind === 'generic' || candidate.kind === 'instagram')
  );
}

export const knownGrantSources: GrantSource[] = Array.isArray(grantSourcesData)
  ? grantSourcesData.filter(isGrantSource)
  : [];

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

    const tail = path
      .split('/')
      .filter(Boolean)
      .slice(-2)
      .join(' / ');

    return `${host} - ${tail}`;
  } catch {
    return url;
  }
}

export function buildGrantSources(extraSourceUrls: string[]): GrantSource[] {
  const merged = [...knownGrantSources];
  const seenUrls = new Set(knownGrantSources.map((source) => source.url.toLowerCase()));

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
