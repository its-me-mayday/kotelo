# 0001. Record architecture decisions

- Status: accepted
- Date: 2026-12-11

## Context

Kotelo is designed with many deliberate trade-offs: hosting, AI providers, module system, visibility rules. These decisions need to stay understandable as the project grows.

## Decision

Every significant architecture decision is recorded as a numbered Markdown file in `docs/adr/`, with the sections Context, Decision and Consequences. A superseded record is kept and marked as superseded by the newer one.

## Consequences

- The reasoning behind the design is versioned together with the code.
- Changing a decision requires a new record, which makes the change explicit.
