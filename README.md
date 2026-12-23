# KrishiHaat — Farm-to-Home Harvest Pre-Order Platform (Frontend)

KrishiHaat connects verified farmer groups and agricultural operators directly
with buyers. Operators publish upcoming harvest batches (crop, quantity,
price per kg, district, harvest date); buyers browse and **pre-order before
harvest day**, paying securely online with SSLCommerz. An admin manages
crops, users, operator verification, orders, and payment transactions.

This repository is the **frontend** (Next.js). The backend (Express + MongoDB
+ Better Auth) lives in the companion repository/folder
`assignment-10(server)` — see its `README.md` for backend setup. Both must be
running for the app to work.

## Main features

- **Public marketplace** — home page with featured harvests (real API data),
  category browsing, harvest search/filter/sort/pagination, and batch detail
  pages with pre-order.
- **Accounts & roles** — email/password registration as Buyer or Operator
  (Better Auth), optional Google sign-in, role-based dashboards:
  - *Buyer:* overview stats, my orders, payment history + retry, payments,
    profile, AI assistant.
  - *Operator:* overview stats, create/edit/delete harvest batches, batch
    status management (Dispatched → Delivered, Cancel), incoming orders with
    buyer delivery details, sales & earnings, profile (incl. farm name), AI
    assistant.
  - *Admin:* platform statistics + revenue-by-category chart, crop CRUD,
    users, operator verification (approve / reject / unverify), batches,
    orders, payment transactions ledger, profile.
- **Payments** — SSLCommerz (sandbox by default). Order/payment status is
  always decided by the backend after server-side gateway validation; result
  pages at `/payment/success`, `/payment/fail`, `/payment/cancel`.
- **AI harvest assistant** — chat assistant (`/ai-assistant` and in both
  dashboards) powered by the backend's Gemini integration. The Gemini key
  exists only on the server.
- **Polish** — consistent toast notifications, loading skeletons, friendly
  empty/error states, custom 404, responsive layouts.

## Technologies

- Next.js 16 (App Router) + React 19 + TypeScript
- Tailwind CSS 4, shadcn-style components (Base UI), Lucide icons
- Better Auth client (session cookie + JWT plugin for API calls)
- Backend APIs consumed over REST (see the backend README)

## Main routes

| Route | Purpose |
|---|---|
| `/` | Home (featured harvests, how it works, categories) |
| `/batches`, `/batches/[id]` | Browse harvests / batch details + pre-order |
| `/about` | About KrishiHaat |
| `/login`, `/register` | Sign in / create Buyer or Operator account |
| `/payment/success`, `/payment/fail`, `/payment/cancel` | SSLCommerz result pages |
| `/ai-assistant` | Public AI assistant |
| `/dashboard/user/*` | Buyer dashboard (overview, orders, payments, profile) |
| `/dashboard/operator/*` | Operator dashboard (batches, add-batch/my-batches, orders, sales, profile) |
| `/dashboard/admin/*` | Admin dashboard (stats, crops, users, operators, batches, orders, transactions) |
| `/dashboard/profile` | Shared entry — redirects to your role's profile page |

## Frontend setup (beginner-friendly)

Prerequisites: **Node.js 18+** and the backend running (below).

```bash
# 1. Install dependencies
npm install

# 2. Configure the backend URL your browser should call.
#    Copy the example file and keep the default for local development:
copy .env.example .env.local      (Windows)
# cp .env.example .env.local      (macOS/Linux)

# 3. Start the development server (http://localhost:3000)
npm run dev
```

Useful scripts:

```bash
npm run typecheck   # TypeScript check
npm run lint        # ESLint
npm run build       # Production build
npm run start       # Serve the production build
```

### Environment variables (frontend)

Only **one** variable, and it is a public URL (safe to expose to the browser):

| Name | Meaning | Local example |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Origin of the Express backend (Better Auth + APIs live there) | `http://localhost:5000` |

**Never** put backend secrets (`BETTER_AUTH_SECRET`, database URLs, Gemini or
SSLCommerz keys) in any frontend env file — they belong only in the backend's
`.env`.

### Backend setup (summary)

Full instructions are in the backend repository's README. In short:

```bash
cd ../assignment-10(server)     # the backend folder
npm install
copy .env.example .env          # then fill in your own values (see backend README)
npm run seed                    # optional, idempotent demo data
npm run dev                     # http://localhost:5000
```

First admin account: there is deliberately **no public admin registration**.
After creating any account through the app, the project owner promotes it by
setting `role: "admin"` on that user document in MongoDB. No demo passwords
are committed to this repository — create your own accounts via `/register`.

## Deployment notes

1. Deploy the backend first (any Node host) with production env values:
   `NODE_ENV=production`, a strong `BETTER_AUTH_SECRET` (32+ chars), and
   `https://` URLs for `BETTER_AUTH_URL`, `CLIENT_URL`, `FRONTEND_URL` — the
   backend refuses to start in production without them.
2. Deploy this frontend with `NEXT_PUBLIC_API_URL` pointing at the deployed
   backend origin.
3. Point SSLCommerz callback/IPN URLs at the **public backend** URLs and keep
   `SSLCOMMERZ_IS_LIVE=false` (sandbox) until you have live store credentials.
4. Run `npm run seed` once against the production database if you want the
   demo crop/batch mix (it is safe to re-run).
