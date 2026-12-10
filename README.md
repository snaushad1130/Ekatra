# GROUPBUY — Buy Together. Save Together.

A front-end prototype for a collective property-buying platform. Buyers browse properties, join group-buying offers and book site visits; builders manage projects, pricing tiers and enquiries; admins moderate the platform.

![Home page](docs/screenshot.png)

> **Prototype only.** All data is fictional and lives in memory in the browser. There is no backend, real authentication, payments or messaging. Refreshing the page resets everything.

## Getting started

Requires Node.js 20.19+ or 22.12+ (needed by Vite 8).

```bash
npm install
npm run dev       # start the dev server at http://localhost:5173
npm run build     # production build into dist/
npm run preview   # serve the production build locally
```

### Trying the roles

Use the dark **PROTOTYPE** bar at the top to switch between Guest, Buyer, Builder and Admin, and between Desktop and Mobile layouts. Sample logins (all use password `Demo@123`):

| Role    | Email                   |
|---------|-------------------------|
| Buyer   | buyer@groupbuy.demo     |
| Builder | builder@groupbuy.demo   |
| Admin   | admin@groupbuy.demo     |

## Project structure

```
src/
├── main.jsx                 # Entry point: mounts <App /> inside the state provider
├── App.jsx                  # App shell: route table, layouts, navigation, prototype controls
├── styles.css               # All styles (CSS custom properties at the top)
├── data/seed.js             # Fictional seed data: cities, builders, projects, properties, groups, users…
├── state/
│   ├── AppState.jsx         # In-memory store (useApp) with actions/selectors + group pricing helpers
│   └── nav.js               # Navigation context (useNav)
├── components/
│   ├── ui.jsx               # UI primitives: Button, Card, Modal, Tabs, Icon, charts, PropertyArt, formatters…
│   └── cards.jsx            # PropertyCard, GroupCard, TierLadder, GroupCounts
└── pages/
    ├── public.jsx           # Home, How it works, About, Contact, For builders, sign-in/registration flows
    ├── buyer.jsx            # Explore, property detail, buyer dashboard, saved, compare, visits, bookings, profile
    ├── groups.jsx           # Group list, group detail, join flow, create group, invites
    ├── builder.jsx          # Builder portal pages
    └── admin.jsx            # Admin console pages
reference/prototype.html     # The original single-file prototype, kept for side-by-side comparison
```

### How navigation works

There is no URL router yet. `App.jsx` holds the current page in state, and pages call `go(pageName, params)` to navigate (for example `go('property', { id: 'p1' })`). The `ROUTES` table in `App.jsx` maps each page name to its component and the role allowed to see it. Adding a real router (such as React Router) is a natural early step.

## Where this code came from

The prototype was originally delivered as one compiled HTML file (kept in `reference/`). This project was recovered from that file:

- The original styles were kept as-is.
- The compiled JavaScript was split back into modules, converted back to JSX, and the top-level components, helpers and data were given descriptive names.
- The result was checked against the original by running thousands of identical, randomly chosen clicks in both versions (desktop and mobile widths) and comparing the rendered page after each step. They matched every time, with no console errors.

**Known rough edges** to clean up as you develop:

- Variables *inside* components still use short machine-generated names (`e`, `t`, `n`…), and some logic is written in a compact style (`a && b()`, comma expressions). Rename and simplify these as you touch each file.
- Some files are large (`builder.jsx`, `buyer.jsx`). Split them into one file per page as you work on them.
- There are no tests yet.

## Deploying

`npm run build` outputs a static site in `dist/`. It can be hosted on GitHub Pages, Netlify, Vercel or any static host. The Vite config uses a relative `base`, so it also works from a sub-path such as `https://<user>.github.io/<repo>/`.
