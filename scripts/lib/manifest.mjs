import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MANIFEST_DIR } from './config.mjs';

const SEMVER = /^\d+\.\d+\.\d+$/;

/** Permissions the extension is allowed to request. Anything else fails validation on purpose. */
export const ALLOWED_PERMISSIONS = new Set(['storage', 'activeTab', 'scripting']);
export const ALLOWED_OPTIONAL_PERMISSIONS = {
  chromium: new Set(['browsingData', 'system.display']),
  firefox: new Set(['browsingData'])
};

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

/**
 * Deep-merges an override into a base manifest. Arrays are concatenated without duplicates,
 * keys starting with "$" are treated as comments and dropped.
 */
export function mergeManifest(base, override) {
  const out = structuredClone(base);
  for (const [key, value] of Object.entries(override)) {
    if (key.startsWith('$')) {
      continue;
    }
    if (Array.isArray(value) && Array.isArray(out[key])) {
      out[key] = [...new Set([...out[key], ...value])];
    } else if (isPlainObject(value) && isPlainObject(out[key])) {
      out[key] = mergeManifest(out[key], value);
    } else {
      out[key] = structuredClone(value);
    }
  }
  return out;
}

export function loadManifestParts(flavour) {
  const read = (name) => JSON.parse(readFileSync(join(MANIFEST_DIR, `${name}.json`), 'utf8'));
  return { base: read('base'), override: read(flavour) };
}

export function createManifest(flavour, version) {
  const { base, override } = loadManifestParts(flavour);
  const manifest = mergeManifest(base, override);
  manifest.version = version;
  return manifest;
}

/**
 * Validates a generated manifest. Returns a list of error strings (empty = valid).
 *
 * @param {object} manifest
 * @param {{ flavour: 'chromium' | 'firefox', version: string, packageDir?: string }} opts
 */
export function validateManifest(manifest, { flavour, version, packageDir }) {
  const errors = [];
  const err = (m) => errors.push(m);

  if (manifest.manifest_version !== 3) err('manifest_version must be 3');
  if (!manifest.name || manifest.name.length > 75) err('name is required and must be <= 75 characters');
  if (!manifest.description || manifest.description.length > 132) {
    err('description is required and must be <= 132 characters (Chrome Web Store limit)');
  }
  if (!SEMVER.test(manifest.version || '')) err(`version "${manifest.version}" is not X.Y.Z`);
  if (version && manifest.version !== version) {
    err(`manifest version ${manifest.version} does not match package version ${version}`);
  }

  for (const p of manifest.permissions || []) {
    if (!ALLOWED_PERMISSIONS.has(p)) err(`permission "${p}" is not on the allow list`);
  }
  for (const p of manifest.optional_permissions || []) {
    if (!ALLOWED_OPTIONAL_PERMISSIONS[flavour].has(p)) {
      err(`optional permission "${p}" is not allowed for ${flavour}`);
    }
  }
  if (manifest.host_permissions?.length) err('host_permissions are not expected (activeTab is used instead)');
  if (manifest.background) err('no background script is expected');
  if (manifest.content_security_policy) err('custom content_security_policy is not expected');

  if (flavour === 'firefox') {
    const gecko = manifest.browser_specific_settings?.gecko;
    if (!gecko?.id) err('Firefox manifest needs browser_specific_settings.gecko.id');
    if (!gecko?.data_collection_permissions?.required?.length) {
      err('Firefox manifest needs gecko.data_collection_permissions (required for new AMO submissions)');
    }
    if ('minimum_chrome_version' in manifest) err('minimum_chrome_version must not be in the Firefox manifest');
  } else if (manifest.browser_specific_settings) {
    err('browser_specific_settings must not be in the Chromium manifest');
  }

  if (packageDir) {
    const files = [
      manifest.action?.default_popup,
      ...Object.values(manifest.icons || {}),
      ...Object.values(manifest.action?.default_icon || {})
    ].filter(Boolean);
    for (const f of files) {
      if (!existsSync(join(packageDir, f))) err(`referenced file "${f}" is missing`);
    }
  }

  return errors;
}
