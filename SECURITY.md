# Security Policy

## Supported versions

Only the latest released version receives security fixes.

## Reporting a vulnerability

Please do **not** open a public issue for security problems. Use GitHub's private vulnerability
reporting instead: **Security → Report a vulnerability** on
<https://github.com/krocon/extract-colors-extension/security/advisories/new>.

Please include the affected version and browser, steps to reproduce and the impact you expect.
You will get an answer as soon as possible; fixes are released as a new version in all stores.

## Security principles of this project

- Minimal permissions: `activeTab`, `scripting`, `storage`; `browsingData` and `system.display` are
  optional and requested only on use. No host permissions.
- No network access, no remote code, no `eval`/`new Function`, no `innerHTML` with page data.
- The build validates every manifest against a permission allow list and scans packages for
  accidentally included secrets.
- Store credentials exist only as GitHub Actions secrets of the protected `store-publishing`
  environment and are never written to the repository or to logs.
