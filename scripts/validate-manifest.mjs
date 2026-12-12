#!/usr/bin/env node
/** Generates the manifest for every browser target in memory and validates it. */
import { TARGETS, readPackageJson } from './lib/config.mjs';
import { createManifest, validateManifest } from './lib/manifest.mjs';

const { version } = readPackageJson();
let failed = false;

for (const [target, { flavour }] of Object.entries(TARGETS)) {
  const errors = validateManifest(createManifest(flavour, version), { flavour, version });
  if (errors.length) {
    failed = true;
    console.error(`✗ ${target}:\n  - ${errors.join('\n  - ')}`);
  } else {
    console.log(`✓ ${target} manifest valid (v${version})`);
  }
}

process.exit(failed ? 1 : 0);
