#!/usr/bin/env node
/**
 * Verifies browser ZIPs: test-extracts every entry (CRC check), validates the manifest inside,
 * rejects forbidden files and compares the content with the unpacked build.
 *
 *   node scripts/verify-artifacts.mjs     # verifies everything listed in artifacts/build-manifest.json
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ARTIFACTS_DIR, EXCLUDED_FILE_PATTERNS, TARGETS } from './lib/config.mjs';
import { validateManifest } from './lib/manifest.mjs';
import { readZip } from './lib/zip.mjs';

const SECRET_PATTERNS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}\b/,
  /\bAIza[0-9A-Za-z_-]{35}\b/,
  /"client_secret"\s*:/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/
];

export function verifyArtifact(zipPath, { target, version, expectedDir }) {
  const errors = [];
  const entries = readZip(readFileSync(zipPath)); // throws on CRC errors
  const names = entries.map((e) => e.name);

  const manifestEntry = entries.find((e) => e.name === 'manifest.json');
  if (!manifestEntry) {
    errors.push('manifest.json missing at zip root');
  } else {
    const manifest = JSON.parse(manifestEntry.data.toString('utf8'));
    errors.push(...validateManifest(manifest, { flavour: TARGETS[target].flavour, version }));
  }

  for (const { name, data } of entries) {
    if (name !== 'manifest.json' && EXCLUDED_FILE_PATTERNS.some((re) => re.test(name))) {
      errors.push(`forbidden file in package: ${name}`);
    }
    if (/\.(js|json|html|css|txt)$/.test(name)) {
      const text = data.toString('utf8');
      for (const re of SECRET_PATTERNS) {
        if (re.test(text)) errors.push(`possible secret in ${name} (${re})`);
      }
    }
    if (expectedDir) {
      const onDisk = join(expectedDir, name);
      if (!existsSync(onDisk) || !readFileSync(onDisk).equals(data)) {
        errors.push(`content of ${name} differs from ${expectedDir}`);
      }
    }
  }
  if (new Set(names).size !== names.length) errors.push('duplicate entries in zip');

  if (errors.length) {
    throw new Error(`${zipPath} failed verification:\n  - ${errors.join('\n  - ')}`);
  }
  return names;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const report = JSON.parse(readFileSync(join(ARTIFACTS_DIR, 'build-manifest.json'), 'utf8'));
  for (const a of report.artifacts) {
    const names = verifyArtifact(join(ARTIFACTS_DIR, a.file), { target: a.target, version: report.version });
    console.log(`ok ${a.file} (${names.length} files)`);
  }
}
