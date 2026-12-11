# Conventions

## Code

- Code, identifiers, commits and technical documentation are written in English.
- Source code contains no comments: names, types and tests carry the meaning. `pnpm check:comments` enforces it.
- Every design choice maps to a named, documented pattern: Ports and Adapters, Repository, Adapter, Strategy, Chain of Responsibility, Composition Root with dependency injection, Use Case, Observer, Transactional Outbox, Registry, Specification, Value Object, Result.
- Domain errors are returned as `Result` values, never thrown.
- The application follows the Twelve-Factor methodology: configuration lives in the environment and is validated at startup.
- Every user-facing string goes through i18n. English is the source and fallback language; Italian is the second language.

## Dependencies

Kotelo uses as few dependencies as possible. See [security.md](security.md) for the policy and the vulnerability assessment.

## Architecture boundaries

Enforced by `pnpm check:boundaries`:

- `packages/domain` depends on nothing.
- `packages/ports` depends only on the domain.
- `packages/use-cases` depends only on ports and domain.
- Modules depend only on `module-sdk` and `ui`, so each one can move to its own repository.
- Only applications depend on adapters.
- Every imported workspace package is declared in `package.json`.
- Relative imports never leave their package.
- Workspace packages never form a dependency cycle.

## Every package

Each service and module ships the same scripts, run by `pnpm verify` for the whole workspace:

| Script          | Purpose                                 |
| --------------- | --------------------------------------- |
| `build`         | Compile to `dist`                       |
| `typecheck`     | Strict type checking                    |
| `lint`          | ESLint with type-aware rules            |
| `test`          | Unit and contract tests                 |
| `test:coverage` | Tests with blocking coverage thresholds |

Each package declares its own dependencies, so it can be extracted with its tooling.

## Testing

- Every feature is covered by tests, written first (TDD).
- Coverage thresholds are blocking: 90% lines, statements and functions, 85% branches.
- Use cases are tested against in-memory fakes; adapters run the shared contract tests.

## Commits

- Conventional Commits in English, lower-case subject, header up to 100 characters.
- No co-author trailers.
- Every commit is atomic: one logical change that passes the checks on its own.
- Git hooks in `.githooks`, enabled by `pnpm install`:
  - `commit-msg` validates the message;
  - `pre-commit` runs formatting, comment, boundary and dependency checks;
  - `pre-push` runs the full `pnpm verify`.

## Showing work

Anything that can be looked at is served on localhost. The quality report: `pnpm report && pnpm report:serve`, then open http://localhost:4400.
