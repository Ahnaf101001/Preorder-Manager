# Preorder Manager

A full-stack preorder campaign dashboard built with **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS v4** and **libSQL** (SQLite locally, [Turso](https://turso.tech) in production). Deployed on Netlify at **https://preordermanager.netlify.app**.

| Layer | Technology |
|---|---|
| Framework | Next.js 16.5 (App Router, Route Handlers, Turbopack) |
| Language | TypeScript (strict) |
| Database | libSQL via `@libsql/client` — Turso in production, SQLite file locally |
| Styling | Tailwind CSS v4, light/dark themes |
| Hosting | Netlify (Next.js Runtime — no separate backend needed) |

> **Note on Prisma:** The assessment specified Prisma + SQLite. Prisma's binary engines could not be downloaded in the original build environment, so the app uses `@libsql/client` with hand-written, fully parameterised SQL. `prisma/schema.prisma` documents the equivalent model.

---

## Features

**Dashboard**
- KPI strip: total preorders, live now, scheduled, inactive, products covered
- Filter tabs with live counts: All · Live · Scheduled · Ended · Active · Inactive
- Debounced search by name or `#ID` (press <kbd>/</kbd> to focus)
- Sortable columns (name, products, start, end, created), server-side pagination
- Inline status toggle with optimistic updates and rollback on failure
- Bulk select → activate / deactivate / delete
- Responsive table on desktop, card list on mobile (375px → 1440px+)
- Skeleton loading, empty states, error states, toast notifications

**Create / Edit**
- Real-time validation using the *same* rules as the API (`src/lib/validation.ts`)
- Live summary panel: lifecycle preview (Live / Scheduled / Ended / Inactive), window length
- Card-style condition picker, product stepper, optional end date
- Edit page loads server-side and returns a real 404 for unknown IDs; delete from the danger zone

**Platform**
- `GET /api/health` uptime + database probe
- Schema auto-created on first request (`CREATE TABLE IF NOT EXISTS`) and seeded with demo data when the table is new
- Error boundary (`error.tsx`, `global-error.tsx`), custom `not-found.tsx`
- SEO: metadata, OpenGraph/Twitter cards, generated OG image, `robots.txt`, `sitemap.xml`
- Security headers and `no-store` caching for API routes

---

## Quick start (local)

```bash
npm install
cp .env.example .env      # optional — defaults to file:dev.db
npm run dev               # http://localhost:3000
```

The SQLite file and table are created automatically on the first request. To reset to sample data:

```bash
npm run db:seed           # DESTRUCTIVE: replaces all rows
```

## Scripts

| Script | Description |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint (flat config, `eslint-config-next`) |
| `npm run typecheck` | Generate route types + `tsc --noEmit` |
| `npm run check` | Lint + typecheck + build |
| `npm run db:setup` | Create table/indexes in the configured database |
| `npm run db:seed` | Reset the configured database to 10 sample preorders |

`db:*` scripts read `.env` automatically and respect `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN`, so you can seed the production database from your machine.

---

## Deploying to Netlify

Netlify detects Next.js and runs API routes and dynamic pages as serverless functions, so **no Render server is required**.

1. **Create a Turso database** (free tier):
   ```bash
   # install: https://docs.turso.tech/cli/installation
   turso auth signup            # or: turso auth login
   turso db create preorder-manager
   turso db show preorder-manager --url      # → libsql://preorder-manager-<org>.turso.io
   turso db tokens create preorder-manager   # → long JWT token
   ```
2. **Set environment variables** in Netlify → *Site configuration → Environment variables*:

   | Key | Value |
   |---|---|
   | `TURSO_DATABASE_URL` | `libsql://preorder-manager-<org>.turso.io` |
   | `TURSO_AUTH_TOKEN` | token from `turso db tokens create` |
   | `NEXT_PUBLIC_SITE_URL` *(optional)* | `https://preordermanager.netlify.app` |

3. **Build settings** (already in `netlify.toml`): build command `npm run build`, publish directory `.next`.
4. Deploy, then open `https://preordermanager.netlify.app/api/health` — expect `"status":"ok"` and `"mode":"remote"`.

> Without `TURSO_*` variables the deployed app falls back to an **ephemeral** SQLite file in `/tmp` (data resets on cold starts). `/api/health` reports `"persistent": false` in that case.

---

## API reference

| Method | Endpoint | Description | Success |
|---|---|---|---|
| GET | `/api/health` | Uptime + DB connectivity | 200 / 503 |
| GET | `/api/preorders` | List (filter, search, sort, paginate) | 200 |
| POST | `/api/preorders` | Create | 201 |
| GET | `/api/preorders/stats` | KPI counts | 200 |
| GET | `/api/preorders/:id` | Get one | 200 / 404 |
| PUT | `/api/preorders/:id` | Replace all fields | 200 / 404 |
| PATCH | `/api/preorders/:id` | Update `status` (boolean) | 200 / 404 |
| DELETE | `/api/preorders/:id` | Delete | 200 / 404 |

Errors are JSON: `{ "error": string, "fieldErrors"?: { field: message } }` — `400` malformed JSON, `422` validation, `404` not found, `503` database not configured.

### `GET /api/preorders` query params

| Param | Values | Default |
|---|---|---|
| `filter` | `all`, `live`, `scheduled`, `ended`, `active`, `inactive` | `all` |
| `q` | text (name contains) or `#123` / `123` (ID) | — |
| `sortField` | `name`, `products`, `created_at`, `starts_at`, `ends_at` | `created_at` |
| `sortOrder` | `asc`, `desc` | `desc` |
| `page` | integer ≥ 1 (clamped to last page) | `1` |
| `pageSize` | 1–100 | `10` |

### Validation rules
- `name` — required, 2–120 chars (whitespace collapsed)
- `products` — integer 1–10,000 (default 1)
- `preorder_when` — `regardless-of-stock` \| `out-of-stock`
- `starts_at` — required, any parseable date (stored as ISO-8601 UTC)
- `ends_at` — optional, must be after `starts_at`
- `status` — boolean (default `true`)

---

## Database schema

```sql
CREATE TABLE IF NOT EXISTS preorders (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  products      INTEGER NOT NULL DEFAULT 1,
  preorder_when TEXT NOT NULL DEFAULT 'regardless-of-stock',
  starts_at     TEXT NOT NULL,          -- ISO-8601 UTC
  ends_at       TEXT,                   -- ISO-8601 UTC, NULL = open-ended
  status        INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
```

---

## Project structure

```
src/
  app/
    api/
      health/route.ts          Health probe
      preorders/route.ts       GET list · POST create
      preorders/stats/route.ts KPI counts
      preorders/[id]/route.ts  GET · PUT · PATCH · DELETE
    preorders/
      page.tsx                 Dashboard
      create/                  Create page (+ loading skeleton)
      [id]/page.tsx            Edit page (server-loaded, 404 aware)
    error.tsx · global-error.tsx · not-found.tsx
    layout.tsx                 Metadata, fonts, theme, toasts, header
    opengraph-image.tsx · robots.ts · sitemap.ts
  components/                  Dashboard, form, KPI strip, UI primitives
  lib/
    db.ts                      libSQL client (Turso / local), schema bootstrap
    preorders.ts               Repository — parameterised queries
    validation.ts              Shared client/server validation
    api.ts                     Route helpers (errors, id parsing)
    format.ts                  Date / number / lifecycle helpers
    use-json.ts                Client fetch hook
netlify.toml                   Netlify build config
setup-db.js · seed.js          CLI database scripts
```

---

## Submitted by

Ahnaf Khan Sadaf
Email: ahnaf10100@gmail.com
Phone: +880 1725-315443
LinkedIn: linkedin.com/in/ahnafkhansadaf
GitHub: github.com/Ahnaf101001
