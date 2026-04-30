import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const EXTRA_SOURCE_FILE_NAME = 'extra-grant-source-urls.txt';

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function resolveCandidatePaths(): string[] {
  const moduleDir = path.dirname(fileURLToPath(import.meta.url));

  return [
    path.resolve(process.cwd(), 'data', EXTRA_SOURCE_FILE_NAME),
    path.resolve(process.cwd(), 'backend', 'data', EXTRA_SOURCE_FILE_NAME),
    path.resolve(moduleDir, '..', '..', 'data', EXTRA_SOURCE_FILE_NAME),
    path.resolve(moduleDir, '..', '..', '..', 'data', EXTRA_SOURCE_FILE_NAME),
  ];
}

export function readExtraGrantSourceUrlsFromFile(): string[] {
  const filePath = resolveCandidatePaths().find((candidate) => existsSync(candidate));
  if (!filePath) return [];

  return readFileSync(filePath, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .filter(isHttpUrl);
}
