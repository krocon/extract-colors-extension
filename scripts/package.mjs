#!/usr/bin/env node
/**
 * Builds and packages browser ZIPs into artifacts/, then verifies them.
 *
 *   node scripts/package.mjs                 # all targets
 *   node scripts/package.mjs chrome          # one target
 *   node scripts/package.mjs --tag v1.2.3    # also check that the tag matches the version
 *
 * Output: artifacts/extract-colors-<target>-v<version>.zip, checksums.txt, build-manifest.json
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { buildTarget, listSourceFiles } from './build.mjs';
import { ARTIFACTS_DIR, ROOT, TARGETS, artifactName, parseTargets, readPackageJson } from './lib/config.mjs';
import { createZip } from './lib/zip.mjs';
import { verifyArtifact } from './verify-artifacts.mjs';

function git(args) {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
  } catch {
    return null;
  }
}

function getTagArg(argv) {
  const i = argv.indexOf('--tag');
  if (i >= 0) return argv[i + 1];
  const ref = process.env.GITHUB_REF;
  return ref?.startsWith('refs/tags/') ? ref.slice('refs/tags/'.length) : null;
}

const argv = process.argv.slice(2);
const { version } = readPackageJson();
const tag = getTagArg(argv);
if (tag && tag !== `v${version}`) {
  console.error(`Tag ${tag} does not match package.json version v${version}`);
  process.exit(1);
}

const targets = parseTargets(argv.filter((a, i) => a !== '--tag' && argv[i - 1] !== '--tag'));
rmSync(ARTIFACTS_DIR, { recursive: true, force: true });
mkdirSync(ARTIFACTS_DIR, { recursive: true });

const files = listSourceFiles();
const results = [];

for (const target of targets) {
  const dir = buildTarget(target, version);
  const entries = [...files, 'manifest.json'].map((name) => ({ name, data: readFileSync(join(dir, name)) }));
  const zip = createZip(entries);
  const name = artifactName(target, version);
  const path = join(ARTIFACTS_DIR, name);
  writeFileSync(path, zip);

  verifyArtifact(path, { target, version, expectedDir: dir });

  const sha256 = createHash('sha256').update(zip).digest('hex');
  results.push({ target, store: TARGETS[target].store, file: name, bytes: zip.length, sha256, entries: entries.length });
  console.log(`packaged ${target.padEnd(8)} ${name} (${zip.length} bytes, ${entries.length} files) verified`);
}

writeFileSync(
  join(ARTIFACTS_DIR, 'checksums.txt'),
  results.map((r) => `${r.sha256}  ${r.file}`).join('\n') + '\n'
);

const commit = process.env.GITHUB_SHA || git(['rev-parse', 'HEAD']);
const dirty = git(['status', '--porcelain', '--', 'src', 'manifests', 'package.json']);
const commitDate = git(['show', '-s', '--format=%cI', 'HEAD']);
writeFileSync(
  join(ARTIFACTS_DIR, 'build-manifest.json'),
  `${JSON.stringify(
    {
      name: 'extract-colors',
      version,
      tag: tag || null,
      commit,
      sourceTreeClean: dirty === '' ? true : dirty === null ? null : false,
      commitDate,
      builtAt: new Date().toISOString(),
      node: process.version,
      artifacts: results
    },
    null,
    2
  )}\n`
);

console.log(`\nartifacts written to ${relative(process.cwd(), ARTIFACTS_DIR) || '.'}/`);
