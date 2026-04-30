import dotenv from 'dotenv';
import { readExtraGrantSourceUrlsFromFile } from '../services/extraGrantSourceFile.js';
import { scrapeGenericGrantPage } from '../services/genericGrantScraper.js';
import { scrapeHelloAliceGrants } from '../services/helloAliceScraper.js';
import { buildGrantSources } from '../services/knownGrantSources.js';
import type { ScanGrantsRequest } from '../validation/scanGrantsSchema.js';

dotenv.config();

const input: ScanGrantsRequest = {
  mode: 'all',
  existingNames: [],
  extraSourceUrls: [],
};

async function main() {
  const fileExtraSourceUrls = readExtraGrantSourceUrlsFromFile();
  const envExtraSourceUrls = (process.env.EXTRA_GRANT_SOURCE_URLS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  const sources = buildGrantSources([...fileExtraSourceUrls, ...envExtraSourceUrls]);

  const passed: Array<{ name: string; count: number }> = [];
  const failed: Array<{ name: string; url: string; error: string }> = [];
  const skipped: Array<{ name: string; url: string; reason: string }> = [];

  for (const source of sources) {
    try {
      if (source.kind === 'instagram') {
        skipped.push({ name: source.name, url: source.url, reason: 'Instagram sources are unsupported.' });
        continue;
      }

      const results =
        source.kind === 'helloalice'
          ? await scrapeHelloAliceGrants(input)
          : await scrapeGenericGrantPage(input, source.url, source.name);

      passed.push({ name: source.name, count: results.length });
      console.log(`PASS\t${source.name}\t${results.length}\t${source.url}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      failed.push({ name: source.name, url: source.url, error: message });
      console.log(`FAIL\t${source.name}\t${message}\t${source.url}`);
    }
  }

  console.log('');
  console.log(`Summary: ${passed.length} passed, ${failed.length} failed, ${skipped.length} skipped.`);

  if (failed.length) {
    console.log('');
    console.log('Failed sources:');
    for (const item of failed) {
      console.log(`- ${item.name}: ${item.error}`);
      console.log(`  ${item.url}`);
    }
  }

  if (skipped.length) {
    console.log('');
    console.log('Skipped sources:');
    for (const item of skipped) {
      console.log(`- ${item.name}: ${item.reason}`);
      console.log(`  ${item.url}`);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
