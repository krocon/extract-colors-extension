# Store publishing

A GitHub release is **not** a store release. Store uploads run only in the manual
**Store publishing** workflow (`.github/workflows/store-publish.yml`), per store, with its own
credentials.

## Status model

Every store job ends with exactly one status:

| Status | Meaning |
| --- | --- |
| `built` | Package exists and is verified (the Release workflow stops here). |
| `uploaded` | Package was uploaded as a draft, not submitted. |
| `under_review` | Submitted; the store is reviewing it. |
| `approved` | The store approved it but it is not live yet (e.g. staged/deferred publishing). |
| `published` | Live in the store. Only set this after you have seen it live. |
| `manual_action_required` | Credentials missing or the store needs a manual step; nothing was sent. |
| `failed` | Upload or submission failed; see the job log. |

The workflow never reports `approved` or `published`, because no store confirms this synchronously.
Check the store's dashboard for these states.

## Store matrix

| Store | Developer account | API / upload | Secrets and variables | Automated | Manual | Status |
| --- | --- | --- | --- | --- | --- | --- |
| **GitHub Releases** | GitHub (krocon) | `gh release create` | none (uses `GITHUB_TOKEN`) | tag → build → release with all ZIPs | write the changelog section | ready |
| **Firefox Add-ons (AMO)** | Firefox Add-ons developer account (free) | AMO API v5 via `web-ext sign` | secrets `AMO_JWT_ISSUER`, `AMO_JWT_SECRET` | submit listed version (validation, signing, review queue) | first listing details/screenshots on AMO, answer reviewer questions | built, not submitted |
| **Chrome Web Store** | Chrome Web Store developer account (one-time registration fee) | Chrome Web Store API v2 | secrets `CWS_CLIENT_ID`, `CWS_CLIENT_SECRET`, `CWS_REFRESH_TOKEN`; variables `CWS_PUBLISHER_ID`, `CWS_EXTENSION_ID` | upload draft; optionally submit for review | **first version must be created in the dashboard**; store listing, privacy tab, permission justifications | built, not submitted |
| **Microsoft Edge Add-ons** | Microsoft Partner Center, Edge program (free) | Edge Add-ons Publish API v1.1 | secrets `EDGE_CLIENT_ID`, `EDGE_API_KEY`; variable `EDGE_PRODUCT_ID` | update draft package; optionally submit | **first submission in Partner Center**; renew the API key (expires about every 72 days) | built, not submitted |
| **Opera Add-ons** | Opera add-ons developer account (free) | no public publishing API | none | package build and verification | upload ZIP and fill in listing on addons.opera.com | built, manual upload |

Set secrets and variables on the GitHub environment **store-publishing**
(*Settings → Environments → store-publishing*). Add yourself as a required reviewer there, so every
store run needs an explicit approval.

## Workflow usage

*Actions → Store publishing → Run workflow*:

- `tag`: an existing release tag, e.g. `v1.3.0`
- `mode`: `upload` (draft only) or `submit` (submit for review; stores publish after approval)
- `stores`: e.g. `firefox,chrome,edge,opera`

The same scripts work locally, for example
`npm run package:chrome && STORE_MODE=upload node scripts/store/chrome.mjs` with the variables in
your shell.

## First release in each store (one-time, manual)

The previous listings belong to another developer account. New listings under your account must
not duplicate them: **unpublish or transfer the old Chrome Web Store and Edge listings first**, or
the new ones can be rejected for duplicate content (Chrome Web Store "Spam and placement" policy).

### Firefox Add-ons (AMO)

1. Create an account at <https://addons.mozilla.org/developers/> and accept the agreement.
2. Create API credentials: *Tools → Manage API Keys* → JWT issuer and secret →
   GitHub secrets `AMO_JWT_ISSUER`, `AMO_JWT_SECRET`.
3. The add-on ID is `extract-colors@krocon` (in `manifests/firefox.json`). It cannot be changed after
   the first upload.
4. Run the workflow with `stores=firefox`, `mode=submit`. The listing metadata comes from
   `store-assets/firefox/amo-metadata.json`. Then add screenshots and the privacy policy on AMO
   (see `store-assets/firefox/checklist.md`).

### Chrome Web Store

1. Register at <https://chrome.google.com/webstore/devconsole> (one-time fee).
2. *New item* → upload `extract-colors-chrome-vX.Y.Z.zip` from the GitHub release.
3. Fill in store listing, privacy practices and permission justifications from
   `store-assets/chrome/checklist.md`. Submit.
4. For automation: create an OAuth client in Google Cloud with the Chrome Web Store API enabled,
   get a refresh token for the scope `https://www.googleapis.com/auth/chromewebstore`
   ([guide](https://developer.chrome.com/docs/webstore/using-api)), and store client ID, secret and
   refresh token as secrets. Publisher ID and item ID go into variables.

### Microsoft Edge Add-ons

1. Register for the Edge program in Partner Center:
   <https://partner.microsoft.com/dashboard/microsoftedge/overview>.
2. *Create new extension* → upload `extract-colors-edge-vX.Y.Z.zip`, fill in the listing from
   `store-assets/edge/checklist.md`, submit.
3. For automation: *Publish API* page → enable → client ID and API key → secrets; the product ID
   (GUID) → variable `EDGE_PRODUCT_ID`
   ([guide](https://learn.microsoft.com/microsoft-edge/extensions/update/api/using-addons-api)).

### Opera Add-ons

1. Sign in at <https://addons.opera.com/developer/>.
2. Upload `extract-colors-opera-vX.Y.Z.zip`, fill in the listing from
   `store-assets/opera/checklist.md` (screenshots 612×408 in `store-assets/opera/screenshots`), submit.
3. Every update: upload the new ZIP the same way. The workflow only prints these steps.
