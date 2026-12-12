#!/usr/bin/env node
/**
 * Opera Add-ons has no public publishing API. This script only checks the prepared package
 * and prints the manual upload steps. It never automates the Opera website.
 */
import { report, resolveArtifact, run } from './common.mjs';

const STORE = 'Opera Add-ons';

await run(STORE, async () => {
  const { file, version } = resolveArtifact('opera');
  report(STORE, 'manual_action_required', {
    version,
    package: file,
    message: 'Opera Add-ons offers no publishing API. The package is built and verified; upload it manually.',
    nextSteps: [
      'Sign in at https://addons.opera.com/developer/ with the Opera developer account.',
      `Upload ${file.split('/').pop()} (from the GitHub release) as a new version of the extension.`,
      'Fill in the listing from store-assets/opera/checklist.md and submit it for moderation.'
    ]
  });
});
