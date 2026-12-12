#!/usr/bin/env node
/**
 * Builds unpacked extensions per browser into dist/<target>/.
 *
 *   node scripts/build.mjs            # all targets
 *   node scripts/build.mjs firefox    # one target
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  DIST_DIR,
  EXCLUDED_FILE_PATTERNS,
  SRC_DIR,
  TARGETS,
  parseTargets,
  readPackageJson
} from './lib/config.mjs';
import { createManifest, validateManifest } from './lib/manifest.mjs';

/** Lists all source files (relative, POSIX separators) that belong into a package. */
export function listSourceFiles(dir = SRC_DIR) {
  const out = [];
  const walk = (d) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const abs = join(d, entry.name);
      if (entry.isDirectory()) {
        walk(abs);
      } else if (entry.isFile()) {
        const rel = relative(dir, abs).split('\\').join('/');
        if (!EXCLUDED_FILE_PATTERNS.some((re) => re.test(rel))) {
          out.push(rel);
        }
      }
    }
  };
  walk(dir);
  return out.sort();
}

export function buildTarget(target, version) {
  const { flavour } = TARGETS[target];
  const outDir = join(DIST_DIR, target);
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  for (const rel of listSourceFiles()) {
    const dest = join(outDir, rel);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, readFileSync(join(SRC_DIR, rel)));
  }

  const manifest = createManifest(flavour, version);
  writeFileSync(join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

  const errors = validateManifest(manifest, { flavour, version, packageDir: outDir });
  if (errors.length) {
    throw new Error(`Invalid ${target} manifest:\n  - ${errors.join('\n  - ')}`);
  }
  return outDir;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { version } = readPackageJson();
  for (const target of parseTargets(process.argv.slice(2))) {
    const dir = buildTarget(target, version);
    console.log(`built ${target.padEnd(8)} v${version} -> ${relative(process.cwd(), dir)}`);
  }
}
