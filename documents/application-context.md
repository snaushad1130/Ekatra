# Ekatra application context

This document describes what the product is, what is in the repository today, and what was decided for GoDaddy hosting. It is the place to start before changing screens or adding a backend.

The React source, styles, and [docs/screenshot.png](../docs/screenshot.png) are the running prototype. The `server/` and `deploy/` folders are empty placeholders. Nothing in those folders is live code.

## Product

Ekatra (“Buy Together. Save Together.”) is a collective property-buying platform. Buyers browse listings, join group-buying offers, and book site visits. Builders manage projects, inventory, pricing tiers, and enquiries. Admins moderate builders, listings, groups, bookings, and complaints.

Joining a group is an expression of interest. A buyer commits only after accepting a builder-confirmed offer. Prices come from tiers the builder sets. A tier price applies only after the builder approves that tier. The client helpers that encode this are `currentPrice`, `isGroupLive`, `reachedTierIndex`, and `approvedTierIndex` in [src/state/AppState.tsx](../src/state/AppState.tsx).

All people, projects, and prices in the app are fictional sample data.

## What runs today

| Piece | What it is |
| --- | --- |
| UI | React 18.3.1, function components, JSX in `.tsx` files |
| Language | TypeScript. `strict`, `noImplicitAny`, and `strictNullChecks` are off in [tsconfig.json](../tsconfig.json) |
| Bundler | Vite 8 with `@vitejs/plugin-react`. `base` is `./` so a built site can sit in a sub-path |
| Styles | One file, [src/styles.css](../src/styles.css). CSS custom properties are at the top |
| Data | In-memory seed in [src/data/seed.ts](../src/data/seed.ts). Refreshing the page resets everything |
| Navigation | In-memory. Pages call `go(pageName, params)`. There is no URL router |
| Backend | None |
| Database | None |
| Auth and payments | Simulated. The prototype bar switches role without a server |

Package name is `ekatra`, version `0.1.0`. Dependencies are only `react` and `react-dom`. Dev dependencies are Vite, the React plugin, `typescript`, and the React type packages.

Screen files (`App.tsx`, `components/ui.tsx`, `components/cards.tsx`, and the five page files) start with `// @ts-nocheck`. TypeScript inferred optional props as required and would have forced edits through the markup. `main.tsx`, `AppState.tsx`, `nav.ts`, and `seed.ts` are typechecked. Do not add `@ts-nocheck` to new files.

The original single-file prototype is kept at [reference/prototype.html](../reference/prototype.html) for comparison. The React app was split out of that file. Behaviour was checked against it; the UI should stay aligned with that prototype unless a change is requested.

## Roles and sample logins

The dark **PROTOTYPE** bar at the top switches Guest, Buyer, Builder, and Admin, and switches Desktop and Mobile layout. It is a development control, not a production login.

Password for every sample user is `Demo@123`.

| Role | Email | Name in seed |
| --- | --- | --- |
| Buyer | buyer@ekatra.demo | Ananya Reddy |
| Builder | builder@ekatra.demo | Rahul Varma |
| Admin | admin@ekatra.demo | Priya Nair |

Home after sign-in is `dashboard` for a buyer, `b-dash` for a builder, and `a-overview` for an admin.

## How to run it locally

Node.js 20.19+ or 22.12+ (Vite 8). This machine has been using Node 22.

```bash
npm install
npm run dev       # Vite dev server. Port 5173, or the next free port
npm run build     # static files in dist/
npm run preview   # serve the production build
npx tsc --noEmit  # typecheck
```

If port 5173 is already in use, Vite prints another port (5174 has been used on this machine).

## Repository layout

```
src/
  main.tsx                 mounts <App /> inside AppStateProvider
  App.tsx                  route table, layouts, navigation, prototype bar
  styles.css               all styles
  vite-env.d.ts            Vite client types, including CSS imports
  data/seed.ts             fictional cities, builders, projects, properties, groups, users
  state/AppState.tsx       in-memory store (useApp), actions, group pricing helpers
  state/nav.ts             navigation context (useNav). NavContext is createContext<any>(null)
  components/ui.tsx        buttons, cards, modal, tables, charts, icons, formatters
  components/cards.tsx     PropertyCard, GroupCard, TierLadder, GroupCounts, PropertyImage
  pages/public.tsx         marketing pages and sign-in flows
  pages/buyer.tsx          explore, property detail, buyer account
  pages/groups.tsx         group list, detail, join, create
  pages/builder.tsx        builder portal
  pages/admin.tsx          admin console
server/                    empty module folders. No Python yet
  app/api/v1/
  app/core/
  app/jobs/
  app/modules/identity/
  app/modules/catalog/
  app/modules/groups/
  app/modules/engagement/
  app/modules/commerce/
  app/modules/trust/
  app/modules/notifications/
  alembic/
  tests/
deploy/                    empty. Meant for nginx or htaccess notes later
documents/                 this guide and the coding standards
docs/screenshot.png        home-page image linked from README.md
reference/prototype.html   original compiled prototype
```

Git remote is `https://github.com/snaushad1130/Ekatra.git`. Day-to-day work is on the local branch `devbrnch`, created from `main`.

## Screens

`ROUTES` in [src/App.tsx](../src/App.tsx) maps a page name to a component, the role allowed to see it (`null` means public, `'buyer'`, `'builder'`, `'admin'`, or `'any'`), and a title.

Public: `home`, `how`, `about`, `contact`, `list-property`, `login`, `register`, `verify`, `forgot`, `reset`, `explore`, `property`, `compare`, `groups`, `group`.

Buyer: `dashboard`, `saved`, `visits`, `bookings`, `profile`, `create-group`. Buyer nav also opens groups, compare, and notifications.

Builder: `b-dash`, `b-verify`, `b-projects`, `b-project`, `b-inventory`, `b-media`, `b-pricing`, `b-offers`, `b-offer-edit`, `b-interests`, `b-groups`, `b-visits`, `b-analytics`, `b-profile`.

Admin: `a-overview`, `a-buyers`, `a-builders`, `a-verify`, `a-projects`, `a-listings`, `a-categories`, `a-campaigns`, `a-offers`, `a-monitor`, `a-bookings`, `a-transactions`, `a-complaints`, `a-notifs`, `a-reports`, `a-audit`, `a-settings`.

`notifications` is allowed for any signed-in role.

## Domains already modelled in the seed

These collections are what a future database must cover. They live only in the browser today.

- Places: `CITIES`, `LOCALITIES` (Hyderabad, Bengaluru, Chennai, Pune, Mumbai, Vijayawada, Visakhapatnam), `CATEGORIES`, `AMENITIES`
- Catalogue: `BUILDERS`, `PROJECTS`, `PROPERTIES`
- Groups: `GROUPS` with tiers, counts (`interested`, `verified`), and status
- People: `BUYERS`, `USERS`
- Activity: `ENQUIRIES`, `VISITS`, `BOOKINGS`, `TRANSACTIONS`, `COMPLAINTS`, `AUDIT_LOG`, `NOTIFICATIONS`
- Also in React state, not in the seed constants: session, favourites, compare list, recently viewed, which groups the current user joined or accepted

Group status moves with counts unless it is one of the manual statuses: Draft, Offer pending builder confirmation, Offer confirmed, Booking in progress, Completed, Expired, Cancelled. Live groups are Open, Interest received, Minimum target reached, Offer pending builder confirmation, and Offer confirmed.

`costBreakdown` estimates charges, GST, and stamp duty for display. The server, when it exists, must recompute price at join and payment time. A stale page must not be able to underpay.

## Target host (decided, not built)

Hosting is **GoDaddy shared cPanel only**. DNS, TLS, the site, the API, and the database stay on that account. There is no Cloudflare and no other proxy in front.

| Concern | Decision |
| --- | --- |
| Static site | `npm run build` on a developer machine. Upload `dist/` to `public_html`. Node does not run on GoDaddy |
| API | One cPanel “Setup Python App”. FastAPI behind Passenger. Passenger is WSGI-first, so the startup file wraps the ASGI app with `a2wsgi`. Mounted at `https://<domain>/api` |
| Database | MariaDB from cPanel, host `localhost`. InnoDB. SQLAlchemy pool size 2, `max_overflow` 0 |
| Background work | cPanel cron once a minute (`python -m app.jobs`). Mail, image resize, notifications. Not a long-running worker |
| Images | Files under `public_html/media`. MariaDB stores the path only |
| Cache and rate limit | No Redis. Rate limits for login, join, and enquiry are rows in MariaDB. Browsers cache hashed build files via `Cache-Control` in `.htaccess` |
| API prefix | `/api/v1` |
| Modules | `identity`, `catalog`, `groups`, `engagement`, `commerce`, `trust`, `notifications` |

Shared hosting caps entry processes, CPU, IO, disk, and MySQL connections. Every visitor hits this account. Keep requests short. When cPanel shows entry-process faults, “too many connections”, or CPU throttling, move the same API and schema to a GoDaddy VPS. Do not change the API for that move.

The empty `server/` tree matches those modules so the first Python code has a place to land. Do not treat those folders as a working API.
