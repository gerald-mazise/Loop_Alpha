# Security Policy

## Local-first design

Loop Alpha v2 runs entirely in the browser:

- **No server calls** for calculations — all GHG accounting, reconciliation, and PCAF attribution happen client-side.
- **No data leaves the machine** — documents, records, and state persist in IndexedDB (Dexie) in your browser only.
- **No secrets committed** — there are no API keys, database credentials, or environment secrets in the repository.

## Supported versions

| Version | Supported |
|---------|-----------|
| v2.0.0  | ✅        |

## Reporting a vulnerability

Please report vulnerabilities privately via a
[GitHub security advisory](https://github.com/gerald-mazise/Loop_Alpha/security/advisories/new)
or email **gerald-mazise@users.noreply.github.com** with:

- A description of the issue
- Steps to reproduce
- Suggested fix (if any)

Please do not open a public issue for security reports. We will acknowledge receipt within 72 hours and keep you updated on the fix timeline.

## Disclaimer

This is a prototype for demonstration and internal tooling. It is not a substitute for audited emissions accounting or legal advice. Regulatory summaries in the app are orientation only.
