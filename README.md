# Kotelo

Kotelo is a family document archive: personal documents, bills, vehicles, home and health records, with deadlines, a calendar and a guiding assistant.

The name comes from the Finnish word _kotelo_, a case or cocoon that keeps things safe.

## Requirements

- Node.js 24 (see `.nvmrc` and `.tool-versions`)
- pnpm 9
- Docker (for the local Supabase stack, from phase 1 onward)

## Getting started

```sh
pnpm install
pnpm verify
```

## Scripts

| Script                    | Purpose                                                                   |
| ------------------------- | ------------------------------------------------------------------------- |
| `pnpm build`              | Build every package                                                       |
| `pnpm test`               | Run all tests                                                             |
| `pnpm test:coverage`      | Run all tests with blocking coverage thresholds (90% lines, 85% branches) |
| `pnpm typecheck`          | Type-check every package                                                  |
| `pnpm lint`               | Lint every package                                                        |
| `pnpm check:comments`     | Fail if source code contains comments                                     |
| `pnpm check:boundaries`   | Enforce architectural dependency rules                                    |
| `pnpm check:dependencies` | Fail on direct dependencies missing from the allowlist                    |
| `pnpm security:audit`     | Fail on known vulnerabilities above medium severity                       |
| `pnpm security:scan`      | Trivy scan of dependencies, secrets and misconfigurations (needs Docker)  |
| `pnpm verify`             | Everything above except the Trivy scan, as run in CI and on pre-push      |
| `pnpm report`             | Build the quality report in `reports/`                                    |
| `pnpm report:serve`       | Serve the report on http://localhost:4400                                 |
| `pnpm db:start`           | Start the local Supabase stack (Studio on http://localhost:54323)         |
| `pnpm db:reset`           | Recreate the local database from migrations and seed                      |
| `pnpm test:db`            | Run the pgTAP tests for schema and row level security                     |

## Repository layout

| Path        | Content                                                                   |
| ----------- | ------------------------------------------------------------------------- |
| `apps/`     | Deployable applications (web app)                                         |
| `packages/` | Shared libraries: domain, ports, use cases, adapters, UI, config, testing |
| `modules/`  | Activatable family modules, each extractable into its own repository      |
| `supabase/` | Database migrations, RLS policies and Edge Functions                      |
| `docs/`     | Architecture notes and decision records                                   |
| `tools/`    | Repository tooling, tested like product code                              |
| `security/` | Dependency allowlist and vulnerability exceptions                         |

## Conventions

See [docs/conventions.md](docs/conventions.md), [docs/security.md](docs/security.md) and [docs/database.md](docs/database.md).

## License

Copyright (C) 2026 Luca Maggio

Kotelo is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License, version 3, as published by the Free Software Foundation. It is distributed without any warranty. See [LICENSE](LICENSE) for the full text.

If you run a modified version of Kotelo as a network service, the AGPL requires you to offer its source code to the users of that service. For commercial licensing outside these terms, contact the copyright holder.
