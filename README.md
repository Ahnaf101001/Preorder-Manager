# Preorder Manager

A full-stack **preorder commerce platform** built with **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS v4** and **libSQL** (SQLite locally, [Turso](https://turso.tech) in production). Merchants schedule campaigns, manage a capped catalog and fulfil orders; customers reserve products with a deposit and track their order. Deployed on Netlify at **https://preordermanager.netlify.app**.

| Layer | Technology |
|---|---|
| Framework | Next.js 16.5 (App Router, Route Handlers, Proxy, Turbopack) |
| Language | TypeScript (strict) |
| Database | libSQL via `@libsql/client` — Turso in production, SQLite file locally |
| Styling | Tailwind CSS v4, light/dark themes, hand-built SVG/CSS charts (no chart library) |
| Hosting | Netlify (Next.js Runtime — no separate backend needed) |

> **Note on Prisma:** The assessment specified Prisma + SQLite. Prisma's binary engines could not be downloaded in the original build environment, so the app uses `@libsql/client` with hand-written, fully parameterised SQL. `prisma/schema.prisma` documents the equivalent campaign model.

---

## Pages

| Route | Audience | What it does |
|---|---|---|
| `/` | Public | Landing page with live store metrics, upcoming releases, *Open Dashboard* / *Place a Preorder* CTAs |
| `/order` | Customers | Checkout portal: pick a product + quantity, contact & shipping details, live deposit/balance summary, confirmation code |
| `/track` | Customers | Look up an order by reference + email or phone; progress timeline, payment and ship date |
| `/dashboard` | Staff | KPIs (total, pending, ready to ship, fulfilled revenue, stock alerts), pipeline chart, recent orders, cash summary |
| `/orders` | Staff | Search (name/email/phone/reference), status tabs with counts, sort by date/amount/customer, pagination, CSV export, inline status changes |
| `/orders/new` | Staff | Create an order from the catalog or as a custom item; automatic total, deposit and balance |
| `/orders/:id` | Staff | Workflow buttons, payment status, timeline + internal notes, edit contact, delete, printable receipt |
| `/products` | Staff | Catalog: SKU, price, deposit, release date, max cap with reserved-vs-remaining bar, campaign link, archive |
| `/preorders` | Staff | **Assessment core** — preorder campaigns list (filter, search, sort, paginate, bulk actions) with create/edit at `/preorders/create` and `/preorders/:id` |
| `/analytics` | Staff | Daily & weekly order trends, top products, status breakdown, deposits vs balance — every chart has a table view |
| `/settings` | Staff | Store name, currency, default deposit %, order ID prefix, support email, live system health |
| `/login` | Staff | Shown only when `ADMIN_PASSWORD` is set |

## Features

**Commerce workflow**
- Order lifecycle `pending → confirmed → processing → fulfilled` (+ `cancelled`, reopenable); invalid transitions are rejected with `409`
- Payment tracking: unpaid · deposit paid · paid in full · refunded; collected vs outstanding amounts
- Capacity caps enforced **atomically** in SQL (`INSERT … SELECT … WHERE` guard), so concurrent checkouts can never oversell
- Products tied to a campaign are only orderable while that campaign is live
- Audit timeline for every order (created, status, payment, notes, edits)
- Money stored as integer minor units; 10 currencies with correct decimals (e.g. JPY has none)

**Campaigns (original assessment)**
- KPI strip, filter tabs with counts, debounced search (press <kbd>/</kbd>), sortable columns, pagination
- Inline status toggle with optimistic updates, bulk activate/deactivate/delete
- Create/edit form with shared client+server validation and a live lifecycle preview

**Platform**
- Unified admin shell: sidebar, top bar with quick order search, mobile drawer; separate storefront layout
- Optional password protection: `src/proxy.ts` gates staff pages and APIs, and handlers re-check (defence in depth); HMAC-signed, HttpOnly session cookie
- `GET /api/health` uptime + database probe (used by the Settings page)
- Schema auto-created on first request and seeded with demo data exactly once (atomic claim, safe across serverless instances)
- Toasts, confirm dialogs, modals, skeletons, `loading.tsx`, `error.tsx`, `not-found.tsx`; responsive from 375px to 1440px+
- SEO: metadata, OpenGraph image, `robots.txt` (admin disallowed), `sitemap.xml`; security headers; `no-store` API caching

---

## Quick start (local)

```bash
npm install
cp .env.example .env      # optional — defaults to file:dev.db
npm run dev               # http://localhost:3000
```

The SQLite file, tables and demo data (10 campaigns, 8 products, 46 orders) are created automatically on the first request. To reset to sample data:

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
| `npm run db:seed` | Reset demo data (campaigns now; catalog + orders on next app start) |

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
   | `ADMIN_PASSWORD` *(recommended)* | password for the staff dashboard — without it the dashboard is open (demo mode) |
   | `ADMIN_SESSION_SECRET` *(optional)* | separate HMAC secret for session cookies |

3. **Build settings** (already in `netlify.toml`): build command `npm run build`, publish directory `.next`.
4. Deploy, then open `https://preordermanager.netlify.app/api/health` — expect `"status":"ok"` and `"mode":"remote"`.

> Without `TURSO_*` variables the deployed app falls back to an **ephemeral** SQLite file in `/tmp` (data resets on cold starts). `/api/health` reports `"persistent": false` in that case.

---

## API reference

**Staff APIs** (require the admin session when `ADMIN_PASSWORD` is set — otherwise `401`):

| Method | Endpoint | Description | Success |
|---|---|---|---|
| GET | `/api/preorders` | Campaigns: list (filter, search, sort, paginate) | 200 |
| POST | `/api/preorders` | Create campaign | 201 |
| GET | `/api/preorders/stats` | Campaign KPI counts | 200 |
| GET · PUT · PATCH · DELETE | `/api/preorders/:id` | Read / replace / toggle `status` / delete | 200 / 404 |
| GET | `/api/orders` | Orders: `status`, `q`, `sort` (`created_at`\|`total_cents`\|`customer_name`), `order`, `page`, `pageSize`; returns per-status `counts` | 200 |
| POST | `/api/orders` | Create (catalog `product_id` or `"custom"` + `item_name`/`unit_price`/`deposit`) | 201 / 409 / 422 |
| GET | `/api/orders/export` | CSV of the current filter (formula-injection safe) | 200 |
| GET · PATCH · DELETE | `/api/orders/:id` | Read / one of `{status}` `{payment_status}` `{contact}` / delete | 200 / 404 / 409 / 422 |
| POST | `/api/orders/:id/notes` | Add an internal timeline note | 201 |
| GET · POST | `/api/products` | List / create product | 200 / 201 / 409 / 422 |
| GET · PUT · DELETE | `/api/products/:id` | Read / update / delete (archives if it has orders) | 200 / 404 / 409 |
| GET · PUT | `/api/settings` | Store settings | 200 / 422 |

**Public APIs:**

| Method | Endpoint | Description | Success |
|---|---|---|---|
| GET | `/api/health` | Uptime + DB connectivity, record counts, auth mode | 200 / 503 |
| GET | `/api/public/products` | Orderable catalog with availability | 200 |
| POST | `/api/public/orders` | Customer checkout (server-side pricing, capacity guard, honeypot) | 201 / 409 / 422 |
| POST | `/api/public/track` | `{reference, contact}` → public order view | 200 / 404 |
| POST | `/api/auth/login` · `/api/auth/logout` | Staff session | 200 / 401 |

Errors are JSON: `{ "error": string, "fieldErrors"?: { field: message } }` — `400` malformed JSON, `401` sign-in required, `404` not found, `409` conflict (sold out, invalid transition, duplicate SKU), `422` validation, `503` database not configured.

### `GET /api/preorders` query params

| Param | Values | Default |
|---|---|---|
| `filter` | `all`, `live`, `scheduled`, `ended`, `active`, `inactive` | `all` |
| `q` | text (name contains) or `#123` / `123` (ID) | — |
| `sortField` | `name`, `products`, `created_at`, `starts_at`, `ends_at` | `created_at` |
| `sortOrder` | `asc`, `desc` | `desc` |
| `page` | integer ≥ 1 (clamped to last page) | `1` |
| `pageSize` | 1–100 | `10` |

### Campaign validation rules
- `name` — required, 2–120 chars (whitespace collapsed)
- `products` — integer 1–10,000 (default 1)
- `preorder_when` — `regardless-of-stock` \| `out-of-stock`
- `starts_at` — required, any parseable date (stored as ISO-8601 UTC)
- `ends_at` — optional, must be after `starts_at`
- `status` — boolean (default `true`)

---

## Database schema

| Table | Purpose |
|---|---|
| `preorders` | Campaign windows (`name`, `products`, `preorder_when`, `starts_at`, `ends_at`, `status`) |
| `products` | Catalog: `sku` (unique), `price_cents`, `deposit_cents` (NULL → store default %), `release_date`, `max_quantity`, `status`, `campaign_id` |
| `orders` | `reference` (unique), customer contact, item snapshot (`item_name`, `sku`, `unit_price_cents`), `quantity`, `total_cents`, `deposit_cents`, `currency`, `status`, `payment_status`, `source`, `estimated_ship_date` |
| `order_events` | Timeline: `created` · `status` · `payment` · `note` · `updated` |
| `settings` | Key/value store settings |
| `app_meta` | One-time markers (demo seeding) |

All timestamps are ISO-8601 UTC strings; all money is integer minor units. Full DDL lives in `src/lib/db.ts` and `src/lib/seed.ts`.

---

## Project structure

```
src/
  app/
    (public)/                  Storefront layout: / · /order · /track
    (admin)/                   Admin shell: /dashboard · /orders · /products · /preorders · /analytics · /settings
    login/                     Staff sign-in (when ADMIN_PASSWORD is set)
    api/                       Route handlers (see API reference)
    error.tsx · global-error.tsx · not-found.tsx · layout.tsx
    opengraph-image.tsx · robots.ts · sitemap.ts
  components/                  Admin shell, managers, forms, charts, UI primitives
  lib/
    db.ts · seed.ts            libSQL client, schema bootstrap, one-time demo seed
    orders.ts · products.ts    Repositories — parameterised queries, capacity guards
    preorders.ts               Campaign repository
    settings.ts · auth.ts      Store settings, HMAC session auth
    commerce-validation.ts     Shared client/server validation
    money.ts · format.ts       Currency and date helpers
    order-status.ts            Workflow graph and labels
  proxy.ts                     Auth gate for staff routes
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
