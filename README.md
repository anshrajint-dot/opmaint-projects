# Opmaint — maintenance reporting dashboard

A full-stack take-home implementation for historical maintenance-event replay, plant-scoped access, CSV imports, immutable report snapshots, and cursor pagination.

## Stack

- React + Vite (responsive dashboard)
- Express / Node.js API
- PostgreSQL 16 + Prisma schema and SQL migration
- JWT authentication with bcrypt password hashes
- Docker Compose, Node test runner

## Run from a clean checkout

1. Install Docker Desktop / Docker Engine with Compose.
2. Copy `.env.example` to `.env`. Set three strong, unique secrets. `JWT_SECRET` should be at least 32 random bytes. Do not commit `.env`.
3. Run `docker compose up --build -d`.
4. Check `docker compose ps` and `curl http://localhost:8080/api/healthz` (or open `http://localhost:8080/api/healthz`). The API readiness response reports database reachability.
5. Sign in using one of the reviewer accounts below. All three accounts use the `SEED_PASSWORD` value from `.env`.

Reviewer accounts (disposable; change the shared password before exposing a deployment):

| Account | Email | Plant | Role |
|---|---|---|---|
| North manager | north.manager@opmaint.test | North Plant | manager |
| North viewer | north.viewer@opmaint.test | North Plant | viewer |
| South manager | south.manager@opmaint.test | South Plant | manager |

The seed is idempotent and re-applies the configured password at API container startup. For production, replace this seed mechanism with a one-time operator bootstrap and individual credentials.

## Fixture imports

Download each provided Google Sheet using **File → Download → Comma Separated Values (.csv)**. Import the North CSV while signed in as `north.manager@opmaint.test` and North Plant is selected; import South while signed in as the South manager. The URL plant determines ownership; there is no site ID accepted from CSV rows.

The importer expects these exact six headers: `event_id,asset_id,order_id,action,occurred_at,received_at`. Timestamps must be ISO UTC with `Z` and whole-second precision. `action` is `OPEN` or `CLOSE`. An invalid row rejects the entire request. A duplicate canonical row is skipped. Differing versions of an event ID are stored so the report replay can identify a conflict.

## Tests

From `server/`:

```sh
npm install
npm test
```

Database-backed route tests require a running PostgreSQL database and are not included in this initial test suite. The included replay tests cover historical event semantics, overlap union, and conflicting event IDs. For local API development, set `DATABASE_URL`, `JWT_SECRET`, run `npx prisma migrate deploy`, then `npm run seed` and `npm start`.

## Data and consistency decisions

- Identity ends at JWT verification: the token identifies a user. Each protected route then loads that user's membership for the URL's site. Missing membership returns 404 to avoid confirming another plant exists; a viewer import returns 403; invalid/missing tokens return 401.
- Events are scoped by `siteId`. The unique `(siteId, canonicalHash)` constraint prevents the same canonical row from being stored twice, including concurrent requests. Hash inputs are the six normalized semantic row values. A changed version hashes differently and remains available for replay.
- Report creation reads the qualifying event set and writes report metadata, asset rows, issue rows, and READY status in one PostgreSQL `RepeatableRead` transaction. The transaction's consistent snapshot prevents an overlapping import from creating a mixed input view; the report is not visible as READY until all rows commit.
- Report assets and issues are stored as snapshot rows. Cursors are base64url-encoded opaque payloads bound to both report ID and list name. Every page request first checks plant membership and report ownership; a cursor is never an authorization token.
- Assets rank by downtime descending then asset ID ascending; issues sort by event ID ascending. Asset cursor comparison uses the same compound ordering.

## Deployment operations

- Failed deployment: inspect `docker compose ps`, `docker compose logs --tail=200 api web db`, `/api/healthz`, container health checks, and migration output. Confirm DB connectivity and disk/volume health before changing data.
- Bad release: roll back to the previous image/build, then restart the previous API and web versions. Run forward-compatible migrations where possible; avoid destructive down-migrations during incident recovery.
- Must survive: PostgreSQL's `pgdata` volume, event history, memberships/users, report metadata and snapshot rows. Container images and frontend build artifacts can be recreated. Back up PostgreSQL and test restores before production use.

## Known gaps / shortcuts

This is a compact take-home implementation, not a hardened production service. The most important gap is the automated test coverage: replay unit tests are included, but database integration tests for simultaneous imports, rejected atomic imports, cursor tampering, plant isolation, and immutable page-two-after-import behavior still need to be added and run against PostgreSQL. Rate limiting, refresh-token/session revocation, CSRF strategy for cookie auth, structured audit logging, and production secret management also need hardening. The JWT is an eight-hour bearer token stored in browser localStorage, which increases impact if an XSS vulnerability is introduced.

## AI assistance and verification

AI assistance was used to scaffold the project structure, suggest replay and authorization approaches, and draft documentation. The implementation should be verified by running the tests, importing both supplied fixtures, checking the sample cutoffs, trying the three roles, and restarting the Compose stack before submission. Do not claim a deployed URL or test result until you have run and recorded it yourself.
