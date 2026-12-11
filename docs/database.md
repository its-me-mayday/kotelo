# Database

Postgres on Supabase. Every permission is enforced in the database with row level security, so no client, Edge Function or future service can bypass it.

## Running locally

```sh
pnpm db:start   # start the local stack (Docker)
pnpm db:reset   # recreate an empty database from migrations
pnpm test:db    # run the pgTAP suite
pnpm db:stop
```

| Service          | URL                    |
| ---------------- | ---------------------- |
| API              | http://127.0.0.1:54321 |
| Postgres         | 127.0.0.1:54322        |
| Studio           | http://127.0.0.1:54323 |
| Mailpit (e-mail) | http://127.0.0.1:54324 |

## Model

| Table              | Purpose                                                                                                                                                                             |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `families`         | A family organization                                                                                                                                                               |
| `family_members`   | Accounts with a role, or managed profiles without an account (children)                                                                                                             |
| `guardianships`    | Guardian and ward, effective while the ward is under 18                                                                                                                             |
| `family_relations` | Parent and partner links between members; siblings and the rest are derived                                                                                                         |
| `facts`            | Shared knowledge: typed values with source document, status (documented, declared, inferred, unverified), validity and append-only versions; visibility follows the source document |
| `documents`        | Document metadata, with visibility and an optional subject                                                                                                                          |
| `document_shares`  | Members a `shared` document is shared with                                                                                                                                          |
| `deadlines`        | Due dates, optionally tied to a document, with recurrence and reminders                                                                                                             |
| `invitations`      | Pending invitations; only the SHA-256 hash of the token is stored                                                                                                                   |
| `audit_events`     | Append-only log of security-relevant actions                                                                                                                                        |

Files live in the private `documents` bucket at `{family_id}/{document_id}/{file}` and inherit the access of their document.

## Roles

| Role            | Reads                | Writes                                                                 |
| --------------- | -------------------- | ---------------------------------------------------------------------- |
| owner           | as a member          | everything an admin does, grants the owner role, approves new members  |
| admin           | as a member          | family settings, members, guardianships, invitations, family documents |
| member          | see visibility below | own documents and deadlines                                            |
| viewer          | see visibility below | nothing                                                                |
| managed profile | cannot sign in       | nothing                                                                |

A family always keeps at least one owner; two are recommended.

## Document visibility

| Visibility | Who can see it                                                          |
| ---------- | ----------------------------------------------------------------------- |
| `family`   | every active member                                                     |
| `personal` | the owner, the subject, and the subject's guardians while under 18      |
| `private`  | the owner only                                                          |
| `shared`   | the owner, the subject and guardians, and the members it is shared with |

A `sensitive` document (health, identity) can never be `family`. A deadline tied to a document follows the document's visibility; any other deadline is visible to the whole family.

## Invitation flow

1. An owner or admin calls `create_invitation`; the raw token is returned once and sent by e-mail.
2. The invitee signs in with the same, verified e-mail and calls `accept_invitation`. The token is single use and expires after 72 hours.
3. The new member stays `pending` and sees nothing until an owner calls `approve_member`.
4. Every step is written to `audit_events`.

## Conventions

- Helpers used by policies live in the `private` schema, which the API does not expose.
- Every `security definer` function pins `search_path = ''` and uses qualified names.
- Column-level grants restrict which fields each role may write; identity columns such as `family_id` and `owner_id` are immutable.
- New tables and functions grant nothing to anonymous users by default.
- Every migration ships with pgTAP tests in `supabase/tests/database`; the security baseline test fails for any table without row level security.

## Homes and places

A home may be anchored to a real place: `latitude`, `longitude` and `place_ref` (an OpenStreetMap reference such as `osm:N:123`) are set together or all empty, and the coordinates must be on the planet. The address is picked from the places a geocoder finds, never typed freely.

The geocoder is Photon, reached through `GEOCODER_URL` (default `https://photon.komoot.io`). Only the text typed in the address field is sent to it, by the server and only for signed in people; nothing else about the family leaves Kotelo. Point `GEOCODER_URL` at a self-hosted Photon to keep it in house.
