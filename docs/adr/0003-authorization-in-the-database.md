# 0003. Authorization enforced in the database

- Status: accepted
- Date: 2026-12-11

## Context

Kotelo holds health, identity and financial documents. Clients talk to Supabase directly, Edge Functions process documents, and modules will add their own tables. Authorization checks spread across these layers would drift apart.

## Decision

- Row level security policies in Postgres are the single source of truth for who can read and change data, including files in Storage.
- Policies call small `security definer` helpers in a non-exposed `private` schema: `has_role`, `member_id`, `guards`, `can_view_document`, `can_edit_document`.
- Multi-step operations that must stay consistent (creating a family, invitations, approvals) are database functions, so they run in one transaction with the same rules.
- Every rule is covered by pgTAP tests, including a baseline test that fails for any public table without row level security.

## Consequences

- Application code, Edge Functions and modules cannot bypass access rules, even by mistake.
- Use cases in TypeScript still validate input, but do not re-implement authorization.
- Moving away from Supabase means porting the policies to another Postgres with the same role model; plain Postgres keeps this portable.
