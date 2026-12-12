#!/usr/bin/env node
/**
 * Microsoft Edge Add-ons upload/submit via the official Publish API (v1.1, API key).
 * https://learn.microsoft.com/microsoft-edge/extensions/update/api/using-addons-api
 *
 * Required env: EDGE_CLIENT_ID, EDGE_API_KEY, EDGE_PRODUCT_ID
 * STORE_MODE=upload (default): update the draft package only.
 * STORE_MODE=submit: update the draft and submit it for certification.
 *
 * Notes: the product must be created manually in Partner Center first. API keys expire
 * (about every 72 days) and have to be renewed in Partner Center.
 */
import { getMode, missingEnv, report, requestJson, resolveArtifact, run, skipForMissingSecrets, sleep } from './common.mjs';

const STORE = 'Microsoft Edge Add-ons';
const REQUIRED = ['EDGE_CLIENT_ID', 'EDGE_API_KEY', 'EDGE_PRODUCT_ID'];
const API = 'https://api.addons.microsoftedge.microsoft.com/v1';

const missing = missingEnv(REQUIRED);
if (missing.length) {
  skipForMissingSecrets(STORE, missing, 'See docs/store-publishing.md#microsoft-edge-add-ons');
}

const headers = () => ({
  Authorization: `ApiKey ${process.env.EDGE_API_KEY}`,
  'X-ClientID': process.env.EDGE_CLIENT_ID
});

function operationId(res) {
  const location = res.headers.get('location') || '';
  const id = location.split('/').filter(Boolean).pop();
  if (!id) throw new Error('No operation ID returned in Location header');
  return id;
}

async function waitForOperation(url, what) {
  for (let i = 0; i < 60; i++) {
    const { body } = await requestJson(url, { headers: headers() }, `${what} status`);
    if (body?.status === 'Succeeded') return body;
    if (body?.status === 'Failed') {
      throw new Error(`${what} failed: ${body.errorCode || ''} ${body.message || ''} ${JSON.stringify(body.errors || [])}`);
    }
    await sleep(10_000);
  }
  throw new Error(`${what} did not finish in time`);
}

await run(STORE, async () => {
  const mode = getMode();
  const { data, version } = resolveArtifact('edge');
  const product = `${API}/products/${encodeURIComponent(process.env.EDGE_PRODUCT_ID)}`;

  const { res: uploadRes } = await requestJson(
    `${product}/submissions/draft/package`,
    { method: 'POST', headers: { ...headers(), 'Content-Type': 'application/zip' }, body: data },
    'Package upload'
  );
  await waitForOperation(`${product}/submissions/draft/package/operations/${operationId(uploadRes)}`, 'Package upload');

  if (mode === 'upload') {
    report(STORE, 'uploaded', {
      version,
      message: 'Draft package updated. It is not submitted and not published.',
      nextSteps: ['Review the draft in Partner Center and publish it, or re-run with mode "submit".']
    });
    return;
  }

  const { res: submitRes } = await requestJson(
    `${product}/submissions`,
    {
      method: 'POST',
      headers: { ...headers(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ notes: `Release v${version}. See CHANGELOG.md in the repository.` })
    },
    'Submission'
  );
  await waitForOperation(`${product}/submissions/operations/${operationId(submitRes)}`, 'Submission');
  report(STORE, 'under_review', {
    version,
    message: 'Submitted for certification. Microsoft publishes the update after certification passes.'
  });
});
