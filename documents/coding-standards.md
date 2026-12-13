# Coding standards for Ekatra on GoDaddy

These rules apply to the React app now and to the FastAPI and MariaDB code when it is written. The host is a GoDaddy shared cPanel account. See [application-context.md](application-context.md) for what exists today and what is only a decision.

The goal is a short request, a correct group join, and code that the next change can reuse. Shared hosting will throttle a large uncached crowd. These standards keep the account inside its CPU, entry-process, and database-connection caps.

## Host limits

- A web request does its database work and returns. It does not send email, resize images, or write a long audit dump.
- Lists are paginated. Do not return every property or group member in one response.
- SQLAlchemy pool size is **2** and `max_overflow` is **0**. Confirm the account’s max user connections in cPanel before raising either number. A few Passenger processes times a larger pool will exhaust the account.
- No Redis. No cache stored on a Python global. Passenger runs more than one process, so those caches would disagree.
- No long-running worker, queue broker, or second server. cPanel cron runs `python -m app.jobs` once a minute. If the previous run is still going, the next minute exits.
- Images and other uploads go under `public_html/media`. MariaDB stores the path. Resize in the cron job, not in the upload request.
- Target a join request under a few hundred milliseconds.
- SQL stays valid on both MariaDB 10.6 and MySQL 8 so a later GoDaddy VPS does not require a query rewrite.

## Reusability

### React

- Build new screens from [src/components/ui.tsx](../src/components/ui.tsx) and [src/components/cards.tsx](../src/components/cards.tsx): `Button`, `Card`, `Modal`, `Field`, `DataTable`, `PropertyCard`, `GroupCard`, `TierLadder`, and the formatters (`formatINR`, `formatPrice`, `formatDate`).
- Price, tier reached, savings, and “is this group live” come from the helpers in [src/state/AppState.tsx](../src/state/AppState.tsx). Do not copy that math into a page. If the rule changes, it changes in one function.
- Navigation goes through `go(pageName, params)` and `useNav()`. Do not invent a second way to change screens until a URL router is added on purpose.
- Styles go in [src/styles.css](../src/styles.css), using the custom properties already defined there. Do not add a second stylesheet or inline a new visual language.
- The existing screen files keep `// @ts-nocheck` so the current markup is not rewritten just to satisfy inferred props. New files are typechecked. Do not add `@ts-nocheck` to a new file.

### Python, when the API exists

- One module per domain: `identity`, `catalog`, `groups`, `engagement`, `commerce`, `trust`, `notifications`. A feature’s rules live in that module’s service.
- Routers under `server/app/api/v1` validate input with Pydantic and call the service. They do not contain transactions or pricing rules.
- There is one implementation of “join a group” and one of “take a payment”. Routes call those functions. Do not open a second transaction that updates membership or money.
- Shared formatting, ids, the database session, and logging live in `server/app/core`. Domain modules do not import each other’s private helpers. They call a public function or share a row through the database.

## Logging

One logging mechanism for the whole account. cPanel does not keep a private systemd journal, and Passenger runs more than one process, so each process must append to the same file through the same logger.

- `server/app/core/logging.py` is the only place that configures the level, the format, the file path, and rotation. Process startup (the Passenger app and `python -m app.jobs`) calls that setup once. No other module calls `logging.basicConfig`, attaches a handler, opens a log file, or uses `print` for operational output.
- Application code, including routers, services, and jobs, obtains a logger with `get_logger(__name__)` from that module. A domain does not invent its own log line or its own file.
- API requests and cron runs append to one rotating file, `logs/ekatra.log`. Each line includes `source` (`api` or `cron`) so the two can be filtered without a second log. Passenger’s captured stdout is not the record.
- Rotation is configured only in that module, by size, with a small number of backups. A log must not fill the disk quota.
- One structured line per API request and per cron run. Fields: time (UTC, ISO-8601), level, source, logger name, `request_id`, route or job name, HTTP status or job result, duration in milliseconds, and user id when a session exists.
- Request middleware creates `request_id` once. Every line for that request, including an unexpected exception, carries the same id. A job uses its job name as the correlation id. The unhandled-exception handler is the only place that logs a traceback, and it uses this logger.
- Levels: `info` for a completed request or job, `warn` for a rejected login, rate limit, or retry, `error` for an unexpected exception. Do not use `debug` on the shared account.
- Never log passwords, refresh tokens, access tokens, OTP codes, `Demo@123`, payment details, or full request and response bodies.
- Do not log inside a loop over listings, members, or rows. One summary line is enough (`count`, duration).
- The React production build does not add new `console.log`, `console.debug`, or `console.info` calls. A development-only trace stays behind a check that Vite removes from `npm run build`. A browser failure that must be kept is one rate-limited POST to a single API route, which writes it through the same logger. The browser does not write a file and does not send a second copy anywhere else.
- Clients never receive a stack trace, SQL text, or a file path. They get a short message and, for a failed write, a stable error code. The `request_id` may be returned so support can find the line in `logs/ekatra.log`.

Example of an acceptable line:

```text
2026-12-10T13:00:00Z info source=api logger=app.api request_id=8f3a route=/api/v1/groups/g1/join status=200 duration_ms=84 user_id=b1
```

## Database

MariaDB from the cPanel “MySQL Databases” screen. Host is `localhost`. The engine is InnoDB. The charset is `utf8mb4`.

- Primary keys are `BIGINT`. Table and column names are lowercase `snake_case`.
- Application code talks to the database only through SQLAlchemy parameters. Do not build SQL by concatenating or interpolating strings.
- Schema changes ship only as Alembic revisions in `server/alembic`. Do not alter tables by hand in phpMyAdmin and leave the migration behind.
- The SQL that defines the database is kept as files, separate from Python. A table change updates both the Alembic revision and the schema file in the same change. A procedure change updates its own file and the procedure installer in the same change.

### Database scripts

Scripts live under `server/sql`. Do not paste a procedure body into a service, a router, or an Alembic revision.

- `server/sql/schema.sql` is the single script for tables, indexes, and constraints. It is the current shape of the database, not a history of alters. A new table or column is added there, and the matching Alembic revision is what an existing database runs.
- Each stored procedure has its own file, `server/sql/procedures/<procedure_name>.sql`. The file is only that procedure: drop it if it exists, then create it. Views, functions, and triggers follow the same rule, one object per file, if they are added later.
- `server/sql/procedures/install.sql` is the one script that installs every procedure into the database. It runs the procedure files in a fixed order and nothing else. When a new procedure file is created, add its line to `install.sql` in the same change. A procedure that is not listed there is not installed.
- Do not add a second installer, and do not install a procedure by running its file on its own and forgetting `install.sql`.
- Names in these files are lowercase `snake_case`, matching the tables. A procedure file name is the procedure name.
- A join is one transaction:
  1. `SELECT ... FOR UPDATE` the group row.
  2. Insert the member if absent. The table has `UNIQUE (group_id, user_id)`.
  3. Update `interested_count` and `verified_count` on that group row.
  4. Commit.
- Do not recompute those counts with `COUNT(*)` on each page view. If a counter drifts, a repair job recounts from the member table.
- Payments and joins accept an idempotency key so a double tap or a retry does not create two tokens or two memberships.
- Bookings and payments are append-only status rows. Do not overwrite history.
- The notification outbox row is inserted in the same transaction as the business change. Cron delivers it. A failed email does not roll back the join.
- Index the columns lists filter on: `city`, `category`, `status`, `builder_id`, and `(group_id, user_id)`.
- No `SELECT *` on a hot list. Name the columns the screen needs.
- No images, session payloads, or notification bodies as large blobs in hot tables.
- Rate-limit state for login, join, and enquiry is a small MariaDB table of recent attempts per IP and per account. Return HTTP 429 when the window is full.
- Backups are cPanel backups plus a scheduled `mysqldump` downloaded off the account.

Group price rules match the client helpers. The server recomputes the approved-tier price at join and payment time. The browser figure is display only.

## Errors and API shape

- HTTP prefix is `/api/v1`.
- Pydantic models are the edge. The service receives already-validated data.
- Success and failure use a small, consistent JSON body. An unexpected exception is written by the shared logger in `server/app/core/logging.py` and returned as a generic message.
- `/health` reports that the process is up. `/ready` runs `SELECT 1`. There is no Redis check.
- Web requests do not call SMTP and do not generate thumbnails.

## TypeScript

- New source is `.ts` or `.tsx` and is included by [tsconfig.json](../tsconfig.json).
- Prefer an explicit props type on a new component. `any` is allowed where the surrounding recovered code is untyped, and it is not the default for new code.
- Do not rename or reformat an existing screen file as part of an unrelated change. Those files were recovered from the single-file prototype and the UI is checked against it.
- Imports stay extensionless (`from '../state/nav'`), matching the current source.

## Naming

- React components are `PascalCase`. Hooks start with `use`. Page names in `go()` stay the existing short ids (`explore`, `b-dash`, `a-overview`).
- Python modules, functions, and database columns are `snake_case`. Pydantic and SQLAlchemy class names are `PascalCase`.
- A boolean reads as a predicate: `is_group_live`, `require_phone`. A count reads as a count: `interested_count`, `verified_count`.
