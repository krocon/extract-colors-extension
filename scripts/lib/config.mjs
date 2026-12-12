import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SRC_DIR = join(ROOT, 'src');
export const MANIFEST_DIR = join(ROOT, 'manifests');
export const DIST_DIR = join(ROOT, 'dist');
export const ARTIFACTS_DIR = join(ROOT, 'artifacts');
export const PRODUCT_SLUG = 'extract-colors';

/** Browser targets and the manifest flavour each one uses. */
export const TARGETS = {
  chrome: { flavour: 'chromium', store: 'Chrome Web Store' },
  edge: { flavour: 'chromium', store: 'Microsoft Edge Add-ons' },
  opera: { flavour: 'chromium', store: 'Opera Add-ons' },
  firefox: { flavour: 'firefox', store: 'Firefox Add-ons (AMO)' }
};

/** Files that must never end up in a browser package. */
export const EXCLUDED_FILE_PATTERNS = [
  /(^|\/)\.DS_Store$/,
  /(^|\/)Thumbs\.db$/,
  /\.map$/,
  /\.(test|spec)\.[cm]?js$/,
  /(^|\/)\.[^/]+$/, // dotfiles such as .env, .keep, .gitignore
  /\.(psd|md|log|tmp|bak|swp)$/i,
  /(^|\/)manifest\.json$/ // generated per target, never copied from src
];

export function readPackageJson() {
  return JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
}

export function parseTargets(argv) {
  const requested = argv.filter((a) => !a.startsWith('-'));
  if (!requested.length || requested.includes('all')) {
    return Object.keys(TARGETS);
  }
  for (const t of requested) {
    if (!TARGETS[t]) {
      throw new Error(`Unknown target "${t}". Use one of: ${Object.keys(TARGETS).join(', ')}, all`);
    }
  }
  return requested;
}

export function artifactName(target, version) {
  return `${PRODUCT_SLUG}-${target}-v${version}.zip`;
}
