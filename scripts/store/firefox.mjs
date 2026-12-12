#!/usr/bin/env node
/**
 * Firefox Add-ons (AMO) submission via `web-ext sign` (AMO API v5, JWT credentials).
 * https://extensionworkshop.com/documentation/develop/web-ext-command-reference/#web-ext-sign
 *
 * Required env: AMO_JWT_ISSUER, AMO_JWT_SECRET
 * STORE_MODE=upload (default): AMO has no "upload without submitting" for listed versions,
 *   so nothing is sent and the job reports manual_action_required.
 * STORE_MODE=submit: submits the version to the listed channel. AMO validates it, signs it
 *   and publishes it after (automatic or manual) review.
 */
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { DIST_DIR, ROOT } from '../lib/config.mjs';
import { getMode, missingEnv, report, resolveArtifact, run, skipForMissingSecrets } from './common.mjs';

const STORE = 'Firefox Add-ons (AMO)';
const REQUIRED = ['AMO_JWT_ISSUER', 'AMO_JWT_SECRET'];

const missing = missingEnv(REQUIRED);
if (missing.length) {
  skipForMissingSecrets(STORE, missing, 'See docs/store-publishing.md#firefox-add-ons-amo');
}

await run(STORE, async () => {
  const mode = getMode();
  const { version } = resolveArtifact('firefox');

  if (mode === 'upload') {
    report(STORE, 'manual_action_required', {
      version,
      message: 'AMO does not support uploading a listed version without submitting it. Nothing was sent.',
      nextSteps: ['Re-run the store workflow with mode "submit" to submit this version to AMO.']
    });
    return;
  }

  // web-ext signs the unpacked build that produced the verified zip (dist/firefox).
  const result = spawnSync(
    'npx',
    [
      '--no-install',
      'web-ext',
      'sign',
      '--source-dir',
      join(DIST_DIR, 'firefox'),
      '--artifacts-dir',
      join(ROOT, 'web-ext-artifacts'),
      '--channel',
      'listed',
      '--amo-metadata',
      join(ROOT, 'store-assets', 'firefox', 'amo-metadata.json'),
      '--approval-timeout',
      '0'
    ],
    {
      cwd: ROOT,
      stdio: 'inherit',
      env: {
        ...process.env,
        WEB_EXT_API_KEY: process.env.AMO_JWT_ISSUER,
        WEB_EXT_API_SECRET: process.env.AMO_JWT_SECRET
      }
    }
  );
  if (result.status !== 0) {
    throw new Error(`web-ext sign exited with code ${result.status}`);
  }
  report(STORE, 'under_review', {
    version,
    message: 'Submitted to the listed channel. AMO publishes the version after its review.'
  });
});
