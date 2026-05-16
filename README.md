# Station Transfer Events Service

A NestJS service that ingests station transfer events idempotently and concurrency-safely, and exposes a reconciliation summary per station.

Two endpoints carry the contract:

- `POST /transfers` — accept a batch of events; safe to retry, safe to send concurrently
- `GET /stations/{station_id}/summary` — return `events_count` and `total_approved_amount` for a station

A `TransferEventStore` interface defines an atomic, idempotent batch-insert contract. The shipped Postgres adapter implements that contract via `INSERT … ON CONFLICT DO NOTHING RETURNING event_id` — row-level locks on the unique PK index serialize concurrent inserts of the same key. A different adapter (in-memory, Redis, SQLite) would implement the same contract with its own primitive (Mutex + Map, `SETNX`, `INSERT OR IGNORE`, etc.), and the service code would not change.

---

## Tech stack

| Layer | Choice |
| --- | --- |
| Language | TypeScript |
| Runtime | Node.js 20 LTS |
| Framework | NestJS 11 |
| ORM | TypeORM (via `@nestjs/typeorm`) |
| Database | PostgreSQL 16 |
| Validation | `class-validator` + `class-transformer` |
| Config | `@nestjs/config` (env validated with class-validator) |
| API docs | `@nestjs/swagger` (OpenAPI + Swagger UI at `/docs`) |
| Health | `@nestjs/terminus` |
| Tests | Jest + Supertest |
| Container | Docker (multistage, `node:20-alpine`) |
| Orchestration | docker-compose v2 |

---

## Requirements

- **Docker** (with Compose v2) — for the Dockerized path
- **Node.js 20** + **npm** — for the local path

That's it. No global tooling needed.

---

## Quick start (Docker)

```bash
docker compose up --build
```

This builds the multistage image, starts Postgres with a healthcheck, waits for the DB to be ready, runs migrations on app startup, and exposes the API on port `3000`.

Verify:

```bash
curl http://localhost:3000/health
# {"status":"ok","info":{"database":{"status":"up"}},...}

curl -X POST http://localhost:3000/transfers \
  -H 'Content-Type: application/json' \
  -d '{
    "events": [
      {
        "event_id": "evt_001",
        "station_id": "S1",
        "amount": 100.5,
        "status": "approved",
        "created_at": "2026-02-19T10:00:00Z"
      }
    ]
  }'
# {"inserted":1,"duplicates":0}

curl http://localhost:3000/stations/S1/summary
# {"station_id":"S1","total_approved_amount":100.5,"events_count":1}
```

Swagger UI: <http://localhost:3000/docs>. Raw OpenAPI JSON: <http://localhost:3000/docs-json>.

Stop everything (and wipe the Postgres volume):

```bash
docker compose down -v
```

---

## Running tests

### Inside Docker (no local toolchain needed)

```bash
docker compose run --rm test
# or: make docker-test
```

This brings up the `db` service (or reuses an existing one), builds the `test` image (which keeps devDeps + the `test/` folder), and runs the full e2e suite. ~3 seconds end-to-end.

### Locally (faster dev loop)

```bash
docker compose up -d db          # bring up only Postgres
cp .env.example .env             # if you haven't already
npm ci
npm test
```

The test setup runs migrations automatically and `TRUNCATE`s `transfer_events` between tests.

### What's covered (11 tests, 4 suites)

| Suite | Test | What it proves |
| --- | --- | --- |
| `transfers-ingest` | 10 unique events → `{inserted:10, duplicates:0}` | Basic happy path |
| `transfers-ingest` | Reposting same batch → `{inserted:0, duplicates:10}`; row count stays at 10 | Cross-batch idempotency |
| `transfers-ingest` | Same `event_id` twice in one batch → `{inserted:2, duplicates:1}` | Intra-batch dedupe (first-wins) |
| `transfers-summary` | Mixed approved/declined/pending → `total_approved_amount` sums only approved; `events_count` covers all statuses | Summary semantics |
| `transfers-summary` | Same events in shuffled order → identical summary | Out-of-order arrival is fine |
| `transfers-summary` | Unknown station → `200` with zeros | No 404 for missing stations |
| `transfers-validation` | Missing `event_id` + negative `amount` + bad date → `400` with all three messages | Fail-fast validation surfaces every issue |
| `transfers-validation` | Empty `events: []` → `400` | Rejects empty batches |
| `transfers-validation` | Unknown extra field → `400` | Whitelist enforcement |
| `transfers-concurrency` | 20 concurrent POSTs of the same 10 events → DB has exactly 10 rows; `inserted` summed across responses = 10 | Same-key contention |
| `transfers-concurrency` | 10 concurrent batches with sliding-window overlap (19 unique IDs) → exactly 19 rows | Partial-overlap contention |

---

## API

### `POST /transfers`

Accepts a batch of transfer events. Behavior:

- **Idempotent by `event_id`** — an event already present in the table is silently skipped
- **Concurrency-safe** — concurrent requests targeting the same `event_id` cannot double-insert
- **Fail-fast validation** — any invalid event rejects the whole batch with `400`
- Always returns `200` on a valid request

Validation rules:

| Field | Rule |
| --- | --- |
| `event_id` | required, non-empty string, max 255 chars |
| `station_id` | required, non-empty string, max 255 chars |
| `amount` | required, finite number, ≥ 0 |
| `status` | required, non-empty string, max 255 chars (any value; only `"approved"` counts toward totals) |
| `created_at` | required, strict ISO8601 |
| `events` | required array, 1–1000 items |

Example error response (400):

```json
{
  "statusCode": 400,
  "message": [
    "events.0.amount must not be less than 0",
    "events.0.created_at must be a valid ISO 8601 date string"
  ],
  "error": "Bad Request",
  "timestamp": "2026-05-16T13:00:00.000Z",
  "path": "/transfers"
}
```

### `GET /stations/{station_id}/summary`

Returns:

```json
{ "station_id": "S1", "total_approved_amount": 450.25, "events_count": 12 }
```

- `events_count` — count of all stored events for the station, **across all statuses**
- `total_approved_amount` — sum of `amount` for rows where `status = 'approved'`
- Stations with **no recorded events return `200` with zeros**, never `404`. Reconciliation endpoints should be queryable without prior existence.

### `GET /health`

Returns `200 { status: "ok", database: { status: "up" } }` when the app is up and Postgres responds to a `SELECT 1` ping. Returns `503` (with `timestamp` + `path` from the global exception filter) otherwise.

### `GET /docs` and `GET /docs-json`

Live Swagger UI and the raw OpenAPI spec.

---

## Design notes

### Idempotency strategy

**Contract (the interface):** `TransferEventStore.insertBatch(events)` is required to be atomically idempotent — concurrent calls with overlapping `event_id`s must not double-insert, and the method must return only the IDs that were actually written. The service code depends on this contract only; it does not assume any specific backend.

**Within the service**, before hitting the store, duplicate `event_id`s in the same batch are deduped in-memory (`Map`, first-wins) so we don't waste backend round-trips on intra-batch repeats. `inserted` = the count of IDs the store reported back. `duplicates` = original batch size − `inserted` (covers both pre-existing rows and intra-batch repeats — one clean number).

**Postgres adapter implementation:** the shipped `PostgresTransferEventStore` implements that contract with a single statement:

```sql
INSERT INTO transfer_events (event_id, station_id, amount, status, created_at)
VALUES (...), (...), (...)
ON CONFLICT (event_id) DO NOTHING
RETURNING event_id;
```

- `event_id` is the **primary key** — the unique B-tree index that backs it is what detects duplicates
- `ON CONFLICT DO NOTHING` makes the insert silent for already-present rows
- `RETURNING event_id` reports exactly which rows were actually written

A different adapter would fulfill the same contract with its own primitive: an in-memory adapter would wrap a `Map` in `async-mutex`'s `Mutex.runExclusive`; a Redis adapter would use `SETNX` (or a Lua script for batch atomicity); a SQLite adapter would use `INSERT OR IGNORE` with `RETURNING`. The service code is unchanged in all cases.

### Concurrency strategy

**Contract:** `insertBatch` must be safe under concurrent invocation — the store, not the service, is responsible for serializing contended writes.

**Postgres adapter implementation:** no application-level locks. No semaphores. No Redis. Concurrency-safety lives entirely in Postgres's row-level locks on the unique index:

> Two concurrent POSTs containing `event_id = "X"` race to insert. Each request opens its own connection from the pool and issues `INSERT … ON CONFLICT DO NOTHING`. Postgres acquires a row-level lock on the unique index entry for `X`. The first transaction wins (returns `X` in its `RETURNING` set); the second sees the constraint violation, `ON CONFLICT` skips the row, and `X` is absent from its `RETURNING` set. Both clients agree afterward: exactly one row exists in the table, exactly one client claims it as inserted. The other counts it as a duplicate.

This serializes only on the *contended key*, not the whole table. Throughput stays high. The summary read uses `READ COMMITTED` (Postgres default), which is safe here: in-flight inserts aren't visible until committed, so we never double-count.

The two concurrency tests in `test/transfers-concurrency.e2e-spec.ts` fire real parallel HTTP requests against the running app and assert the invariant (`SUM(inserted) === unique_ids_count`). Those tests verify the *behavioral contract* — any adapter that fulfills the same contract should pass the same tests.

**A note on operational characteristics across adapters:** the contract is portable, but the guarantees are not equivalent across backends. Postgres gives cross-process, ACID-safe idempotency — multiple app instances behind a load balancer all targeting the same DB stay exactly-once. An in-memory adapter would only be safe within a single process; horizontal scaling would break idempotency. A Redis adapter would give cross-instance correctness with weaker durability than Postgres. Picking an adapter is a deployment-shape decision, not a code change.

### Validation strategy — fail-fast

We chose fail-fast over partial-accept. Any invalid event in the batch → `400`, nothing inserted. Reasons:

- Simpler response shape: stays `{inserted, duplicates}`, no `invalid: [...]` array
- NestJS `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` does this for free at the controller boundary
- Simpler tests and client integration

Trade-off: in production, partial-accept is often friendlier (one bad event shouldn't block 999 good ones). Switching is localized — replace the global pipe with per-event validation in the service. Not done here.

### `events_count` — all statuses

Per the task default. `events_count` includes every stored row for the station regardless of status; `total_approved_amount` filters to approved-only. The two numbers can diverge, and that's intentional — a single number for "how many events did this station produce" is more useful for ops than approved-only.

### `amount` precision

- DTO accepts `amount: number` (matches the JSON spec example: `100.5`)
- DB stores `numeric(18,4)` — exact decimal, 14 digits before the decimal, 4 after
- Postgres returns `numeric` as a **string** to avoid losing precision in `0.1 + 0.2 === 0.30000000000000004` territory
- We aggregate (`SUM`) in SQL on exact decimals, then convert to `number` only at the response boundary

No float drift. No silent precision loss.

### Max batch size

`@ArrayMaxSize(1000)` on the `events` array in the DTO. Batches larger than this are rejected with `400`. Sensible cap; documented in OpenAPI.

### Store interface (port + adapter)

`TransferEventStore` ([src/transfers/store/transfer-event.store.ts](src/transfers/store/transfer-event.store.ts)) is an interface with two methods: `insertBatch` and `getStationSummary`. The Postgres implementation ([src/transfers/store/postgres-transfer-event.store.ts](src/transfers/store/postgres-transfer-event.store.ts)) is the only adapter we ship.

The service depends on the interface, not the adapter — bound via DI under a `Symbol` token in [transfers.module.ts](src/transfers/transfers.module.ts). Swapping to a different backend (in-memory, Redis-fronted, SQLite) is a one-line change in the module's `providers` block.

---

## Project structure

```
src/
├── main.ts                                        # bootstrap, ValidationPipe, filter, SwaggerModule, shutdown hooks
├── app.module.ts                                  # root module
├── openapi.config.ts                              # shared DocumentBuilder config
├── common/filters/http-exception.filter.ts        # global filter (adds timestamp + path)
├── config/
│   ├── env.validation.ts                          # env vars validated via class-validator
│   └── typeorm.config.ts                          # shared DataSource for app + CLI
├── transfers/
│   ├── transfers.module.ts
│   ├── controllers/
│   │   ├── transfers.controller.ts                # POST /transfers
│   │   └── stations.controller.ts                 # GET /stations/:station_id/summary
│   ├── services/
│   │   ├── transfers.service.ts                   # in-batch dedupe, calls store
│   │   └── stations.service.ts                    # wraps store call
│   ├── dto/                                       # request + response shapes
│   ├── entities/transfer-event.entity.ts
│   └── store/                                     # port + Postgres adapter
├── health/
│   ├── health.module.ts
│   └── controllers/health.controller.ts           # GET /health
├── migrations/
│   └── 1778934899000-create-transfer-events.ts
└── scripts/
    └── export-openapi.ts                          # writes openapi.json without needing Postgres
test/
├── jest-e2e.json
├── setup-app.ts
├── transfers-ingest.e2e-spec.ts
├── transfers-summary.e2e-spec.ts
├── transfers-validation.e2e-spec.ts
└── transfers-concurrency.e2e-spec.ts
```

---

## Configuration

Copy `.env.example` to `.env` and adjust as needed. The app fails fast on startup if any required variable is missing or malformed.

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `NODE_ENV` | ✓ | — | one of `development`, `production`, `test` |
| `PORT` |   | `3000` | HTTP port |
| `POSTGRES_HOST` | ✓ | — | use `db` inside docker-compose, `localhost` from host |
| `POSTGRES_PORT` | ✓ | — | typically `5432` |
| `POSTGRES_USER` | ✓ | — | |
| `POSTGRES_PASSWORD` | ✓ | — | |
| `POSTGRES_DB` | ✓ | — | |
| `LOG_LEVEL` |   | `log` | one of `error \| warn \| log \| debug \| verbose` |

No secrets are committed. `.env` is `.gitignore`d; only `.env.example` is in the repo.

---

## Common commands

All available via the `Makefile`, all delegating to npm scripts.

| Command | What it does |
| --- | --- |
| `make install` | `npm ci` |
| `make build` | TS → JS via `nest build` |
| `make dev` | watch-mode dev server (`npm run start:dev`) |
| `make run` | run the compiled app (`npm run start:prod`) |
| `make migrate` | apply pending migrations |
| `make openapi` | regenerate `openapi.json` from source |
| `make test` | run the e2e suite locally (requires Postgres up) |
| `make lint` | ESLint |
| `make format` | Prettier write |
| `make docker-up` | `docker compose up --build` |
| `make docker-down` | `docker compose down -v` (wipes volume) |
| `make docker-test` | run the test suite inside compose |
| `make docker-logs` | follow `app` container logs |

---

## Notes on test coverage and the store interface

The e2e tests in `test/` hit the running app over HTTP and assert on the API contract. The assertions through `request(app)…expect(body)` are **store-agnostic** — they'd remain valid if we swapped the Postgres adapter for an in-memory one.

Two helpers in `test/setup-app.ts` (`truncateTransferEvents`, `countTransferEvents`) issue raw SQL via TypeORM's `DataSource`. These are **test infrastructure**, not behavioral assertions:
- `TRUNCATE` resets state between tests (no API for this; intentionally)
- `SELECT COUNT(*)` is defense-in-depth: confirms the API's reported `inserted` count matches the actual row count

The store interface (`TransferEventStore`) is for production swap-ability, not test swap-ability. A truly multi-store test layer would be **unit tests** against `TransfersService` with a fake store, run in milliseconds with no DB. That's an additional test layer we did not build for this take-home.

---