#!/usr/bin/env node
/**
 * Chrome Web Store upload/submit via the official Chrome Web Store API v2.
 * https://developer.chrome.com/docs/webstore/using-api
 *
 * Required env: CWS_CLIENT_ID, CWS_CLIENT_SECRET, CWS_REFRESH_TOKEN, CWS_PUBLISHER_ID, CWS_EXTENSION_ID
 * STORE_MODE=upload (default): upload the package as draft only.
 * STORE_MODE=submit: upload and submit for review. After approval Chrome publishes the item
 *   with its existing visibility settings, so only use "submit" on purpose.
 *
 * Note: the very first version must be created manually in the Developer Dashboard.
 */
import { getMode, missingEnv, report, requestJson, resolveArtifact, run, skipForMissingSecrets, sleep } from './common.mjs';

const STORE = 'Chrome Web Store';
const REQUIRED = ['CWS_CLIENT_ID', 'CWS_CLIENT_SECRET', 'CWS_REFRESH_TOKEN', 'CWS_PUBLISHER_ID', 'CWS_EXTENSION_ID'];
const API = 'https://chromewebstore.googleapis.com';

const missing = missingEnv(REQUIRED);
if (missing.length) {
  skipForMissingSecrets(STORE, missing, 'See docs/store-publishing.md#chrome-web-store');
}

async function getAccessToken() {
  const { body } = await requestJson(
    'https://oauth2.googleapis.com/token',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.CWS_CLIENT_ID,
        client_secret: process.env.CWS_CLIENT_SECRET,
        refresh_token: process.env.CWS_REFRESH_TOKEN,
        grant_type: 'refresh_token'
      })
    },
    'OAuth token request'
  );
  return body.access_token;
}

await run(STORE, async () => {
  const mode = getMode();
  const { data, version } = resolveArtifact('chrome');
  const item = `publishers/${encodeURIComponent(process.env.CWS_PUBLISHER_ID)}/items/${encodeURIComponent(process.env.CWS_EXTENSION_ID)}`;
  const token = await getAccessToken();
  const auth = { Authorization: `Bearer ${token}` };

  const { body: upload } = await requestJson(
    `${API}/upload/v2/${item}:upload`,
    { method: 'POST', headers: { ...auth, 'Content-Type': 'application/zip' }, body: data },
    'Upload'
  );

  let uploadState = upload?.uploadState;
  for (let i = 0; uploadState === 'IN_PROGRESS' && i < 30; i++) {
    await sleep(10_000);
    const { body: status } = await requestJson(`${API}/v2/${item}:fetchStatus`, { headers: auth }, 'fetchStatus');
    uploadState = status?.lastAsyncUploadState ?? status?.uploadState ?? uploadState;
  }
  if (uploadState && !['SUCCEEDED', 'SUCCESS'].includes(uploadState)) {
    throw new Error(`Upload ended in state ${uploadState}: ${JSON.stringify(upload).slice(0, 500)}`);
  }

  if (mode === 'upload') {
    report(STORE, 'uploaded', {
      version,
      message: 'Package uploaded as draft. It is not submitted and not published.',
      nextSteps: ['Review the draft in the Chrome Web Store Developer Dashboard and submit it, or re-run with mode "submit".']
    });
    return;
  }

  const { body: published } = await requestJson(`${API}/v2/${item}:publish`, { method: 'POST', headers: auth }, 'Publish');
  report(STORE, 'under_review', {
    version,
    message: 'Submitted for review. The item is published automatically after approval, using its existing visibility settings.',
    response: published
  });
});
