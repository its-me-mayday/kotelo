# Security and dependencies

## Dependency policy

- Prefer the platform: Node.js, Web APIs, Postgres and Supabase features come before any library.
- A small, tested piece of our own code is preferred to a dependency with a large tree.
- Every direct dependency is listed in `security/dependency-allowlist.json` with its reason. `pnpm check:dependencies` fails on any dependency not listed, and on listed entries no package uses.
- Adding a dependency requires an allowlist entry in the same commit, with the reason.
- Versions are locked in `pnpm-lock.yaml`; CI installs with `--frozen-lockfile`.

## Vulnerability threshold

No known vulnerability above **medium** severity is accepted: high and critical findings block.

## Vulnerability assessment

| Check                 | Tool                        | Scope                                                           | When                                   |
| --------------------- | --------------------------- | --------------------------------------------------------------- | -------------------------------------- |
| `pnpm security:audit` | pnpm audit (npm advisories) | All dependencies of every package, grouped by package           | `pnpm verify`, pre-push, CI            |
| `pnpm security:scan`  | Trivy, pinned by digest     | Dependencies (development included), secrets, misconfigurations | CI on every push and weekly, on demand |
| `pnpm report`         | Kotelo quality report       | Coverage, dependencies and audit findings per package           | On demand, served on localhost:4400    |

## Exceptions

When a finding above medium has no fix, it may be accepted temporarily in `security/audit-exceptions.json` with its advisory id, a reason and an expiry date. An expired exception blocks again. Trivy exceptions go in `security/trivyignore` with the same discipline.

## Supply chain

- GitHub Actions are pinned to commit SHAs, and the Trivy image to its digest.
- CI runs with read-only repository permissions.
