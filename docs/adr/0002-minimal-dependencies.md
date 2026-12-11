# 0002. Minimal dependencies with a medium vulnerability ceiling

- Status: accepted
- Date: 2026-12-11

## Context

Kotelo stores identity, health and financial documents of a family. Every dependency adds supply-chain risk and maintenance work. A first setup with Turborepo, lefthook, commitlint and dependency-cruiser installed close to 300 packages for tasks the platform can already do.

## Decision

- Direct dependencies are kept to a minimum and approved through `security/dependency-allowlist.json`.
- Repository tooling is written in-house in `tools/`, tested like product code, using only Node.js and the TypeScript compiler: comment check, architecture boundaries, dependency policy, commit message validation, audit evaluation and the quality report.
- `pnpm -r` replaces Turborepo; plain git hooks in `.githooks` replace lefthook.
- Known vulnerabilities above medium severity block the build, through `pnpm audit` in every verification and Trivy in CI.

## Consequences

- Installed packages dropped from 297 to about 180, mostly ESLint and Vitest.
- We own a few hundred lines of tooling, covered by tests.
- No build cache across packages; acceptable at the current size and revisited if builds become slow.

## Exception: pdfjs-dist

Some PDFs carry their text in a form the provider's text extraction misses (payroll software, scans). The browser turns the first page into an image with `pdfjs-dist` before the reading, so the model sees the whole layout. It runs on the client, adds no server dependency, and has no known vulnerability at the pinned version. The stored file stays the original PDF.
