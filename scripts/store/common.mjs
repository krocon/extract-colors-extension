/**
 * Shared helpers for store publishing scripts.
 *
 * Every store script ends with exactly one status line and a JSON report:
 *   built | uploaded | under_review | approved | published | manual_action_required | failed
 * Secrets are read from environment variables only and are never printed.
 */
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ARTIFACTS_DIR, artifactName, readPackageJson } from '../lib/config.mjs';

export const STATUSES = [
  'built',
  'uploaded',
  'under_review',
  'approved',
  'published',
  'manual_action_required',
  'failed'
];

/** Returns the names of required environment variables that are missing or empty. */
export function missingEnv(names) {
  return names.filter((n) => !process.env[n] || !String(process.env[n]).trim());
}

export function resolveArtifact(target) {
  const { version } = readPackageJson();
  const file = join(ARTIFACTS_DIR, artifactName(target, version));
  if (!existsSync(file)) {
    throw new Error(`Package ${file} not found. Run "npm run package:${target}" first.`);
  }
  return { file, version, data: readFileSync(file) };
}

/** Prints the final status (and writes it to the GitHub job summary when available). */
export function report(store, status, details = {}) {
  if (!STATUSES.includes(status)) {
    throw new Error(`Unknown status ${status}`);
  }
  const payload = { store, status, ...details };
  console.log(`\n${store}: ${status}`);
  console.log(JSON.stringify(payload, null, 2));
  if (process.env.GITHUB_STEP_SUMMARY) {
    const lines = [`### ${store}: \`${status}\``];
    if (details.message) lines.push('', details.message);
    if (details.nextSteps?.length) lines.push('', ...details.nextSteps.map((s) => `- ${s}`));
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n\n`);
  }
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `status=${status}\n`);
  }
  return payload;
}

/** Skips a store job in a controlled way when credentials are missing. Exits with code 0. */
export function skipForMissingSecrets(store, missing, docsHint) {
  report(store, 'manual_action_required', {
    message: `Store credentials are not configured, nothing was uploaded. Missing: ${missing.join(', ')}.`,
    nextSteps: [
      'Add the missing values as GitHub Actions secrets of the "store-publishing" environment.',
      docsHint
    ]
  });
  process.exit(0);
}

export function getMode() {
  const mode = process.env.STORE_MODE || 'upload';
  if (!['upload', 'submit'].includes(mode)) {
    throw new Error(`STORE_MODE must be "upload" or "submit", got "${mode}"`);
  }
  return mode;
}

export async function requestJson(url, init, what) {
  const res = await fetch(url, init);
  const text = await res.text();
  let body;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = { raw: text.slice(0, 500) };
  }
  if (!res.ok) {
    throw new Error(`${what} failed with HTTP ${res.status}: ${JSON.stringify(body).slice(0, 800)}`);
  }
  return { res, body };
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function run(store, fn) {
  try {
    await fn();
  } catch (err) {
    report(store, 'failed', { message: err.message });
    process.exit(1);
  }
}
