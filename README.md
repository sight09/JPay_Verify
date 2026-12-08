<p align="center">
  <img src="./public/jpay-logo.png" alt="JPay Verify Logo" width="380" />
</p>

<h1 align="center">JPay Verify</h1>

<p align="center">
  <strong>Verify the Payment. Release with Confidence.</strong><br/>
  QR-based campus payment verification built for Jimma University using <strong>Open Payments</strong>, <strong>GNAP (RFC 9635)</strong>, <strong>Rafiki</strong>, and the <strong>Interledger Protocol</strong>.
</p>

<p align="center">
  <code>Next.js 15 (App Router)</code> • <code>TypeScript</code> • <code>PostgreSQL + Prisma</code> • <code>@interledger/open-payments</code> • <code>Vitest</code>
</p>

---

## Why JPay Verify Exists

Campus vendors (cafeterias, stationery shops, print hubs, mini-markets) lose money and stall queues when they rely on student phone screenshots or verbal "payment sent" confirmations. Screenshots can be forged, reused, or shown for failed/pending transfers.

### Core Security Invariant

> **An order must NEVER become `PAID` until the vendor-side Open Payments Incoming Payment has been independently verified.**

- Students **cannot** directly mark an order `PAID` (`PATCH /api/orders/[id]` is blocked with `403 Forbidden` and logged).
- Webhook notifications **alone** do not mark an order `PAID`—every completion is routed through the server-side **Payment Verification Engine** (`src/services/verification-engine.ts`), which checks 9 invariants inside an atomic PostgreSQL transaction.

---

## How the Payment Flow Works (Developer Overview)

```text
1. Vendor creates order  ──▶  Backend creates IncomingPayment on vendor wallet & generates QR
2. Student scans QR      ──▶  GET /api/payment-requests/[token] loads verified vendor & amount
3. Student gets quote    ──▶  POST /api/orders/[id]/quote locks debit & receive amounts
4. Student authorizes    ──▶  POST /api/orders/[id]/authorize starts GNAP interactive consent
5. Wallet callback       ──▶  /wallet-consent (or Rafiki IDP) redirects to /api/payments/gnap/callback
6. Outgoing payment      ──▶  POST /api/orders/[id]/submit creates OutgoingPayment (idempotent)
7. Independent verify    ──▶  verifyOrderPayment() queries vendor IncomingPayment, evaluates 9 rules,
                              atomically claims consumedByOrderId, and transitions order to PAID
```

---

## Project Structure

```text
├── prisma/
│   ├── schema.prisma               # PostgreSQL schema (18 models, BigInt minor units, 14 statuses)
│   ├── migrations/                 # SQL migrations
│   └── seed.ts                     # Jimma University demo students, vendors, wallets & products
├── public/
│   ├── jpay-logo.png               # Full horizontal wordmark logo
│   └── jpay-mark.png               # Square J + Shield emblem
├── src/
│   ├── app/
│   │   ├── icon.png                # Next.js App Router favicon
│   │   ├── layout.tsx              # Root layout wrapping SidebarShell
│   │   ├── page.tsx                # Landing page with interactive Verification Gate & Protocol Explorer
│   │   ├── login/ & register/      # Role-based auth & one-click judge quick sign-in
│   │   ├── student/                # Student Portal (camera QR scanner, open orders, digital receipts)
│   │   ├── vendor/                 # Vendor POS Console (QR creator, auto-polling, CSV export)
│   │   ├── admin/                  # Admin & Compliance Console (approvals, analytics, audit logs)
│   │   ├── demo/                   # Judge Demo Lab (all 10 test scenarios + 7-node pipeline)
│   │   ├── pay/[token]/            # Two-device QR checkout & verification evidence screen
│   │   ├── wallet-consent/         # Simulated GNAP wallet consent screen
│   │   └── api/                    # Protected REST API routes (auth, orders, webhooks, admin, demo)
│   ├── components/
│   │   ├── sidebar-shell.tsx       # Collapsible desktop sidebar + mobile slide-over drawer
│   │   └── ui/                     # Reusable UI library (Button, Card, StatCard, Modal, StatusBadge, etc.)
│   ├── lib/
│   │   ├── auth.ts                 # jose HS256 JWT sessions, bcryptjs hashing, RBAC, CSRF origin guard
│   │   ├── money.ts                # Exact BigInt minor-unit arithmetic (zero floating-point math)
│   │   ├── status-machine.ts       # Permitted order state transitions
│   │   ├── idempotency.ts          # SHA-256 request-hash idempotency store
│   │   ├── rate-limit.ts           # Sliding-window API rate limiter
│   │   └── audit.ts                # Immutable AuditLog recorder
│   └── services/
│       ├── order-service.ts        # Order creation, QR generation, Quote, GNAP & Outgoing orchestration
│       ├── verification-engine.ts  # Core 9-point independent verifier & atomic DB claim
│       ├── webhook-service.ts      # HMAC-SHA256 X-Rafiki-Webhook-Signature validator & event store
│       └── open-payments/
│           ├── payment-pointer.ts  # $pointer -> HTTPS wallet address normalization
│           ├── real-adapter.ts     # Genuine @interledger/open-payments client (Rafiki)
│           ├── simulation-adapter.ts # Isolated SIMULATION adapter (10 scenarios)
│           └── provider.ts         # Active mode router (SIMULATION vs REAL_TEST_INTEGRATION)
└── tests/
    ├── unit/verification-rules.test.ts
    └── integration/payment-lifecycle.test.ts
```

---

## Developer Quick Start

### 1. Prerequisites
- **Node.js 20+** (tested with Node `v24.18.0`)
- **PostgreSQL 16+** (either via Docker Compose or local PostgreSQL installation)
- **Docker Desktop** *(optional—only needed if running the Rafiki Local Playground containers)*

### 2. Install & Configure Environment
```bash
npm install
cp .env.example .env
```

<details>
<summary>Environment variables reference (<code>.env</code>)</summary>

| Variable | Default / Example | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `postgresql://jimmapay:jimmapay_dev@127.0.0.1:5434/jimmapay_verify?schema=public` | PostgreSQL connection string |
| `SESSION_SECRET` | 64-char hex string | Secret key for signing `jimmapay_session` JWT cookies |
| `APP_URL` | `http://localhost:3015` | Public base URL of the Next.js server |
| `PAYMENT_MODE` | `SIMULATION` | `SIMULATION` or `REAL_TEST_INTEGRATION` |
| `RAFIKI_CLIENT_WALLET_ADDRESS` | `https://cloud-nine-wallet-backend/accounts/gfranklin` | Client wallet URL for live Rafiki mode |
| `RAFIKI_CLIENT_KEY_ID` | `keyid-...` | JWK key ID registered on the Rafiki wallet |
| `RAFIKI_CLIENT_PRIVATE_KEY` | Ed25519 PEM | Private key for signing Open Payments HTTP signatures |
| `RAFIKI_WEBHOOK_SECRET` | shared secret | HMAC-SHA256 secret for `X-Rafiki-Webhook-Signature` |

</details>

### 3. Start PostgreSQL & Initialize the Database

**Option A — Docker Compose (recommended for Linux/macOS or Docker Desktop):**
```bash
docker compose up -d postgres
```

**Option B — Local Windows PostgreSQL cluster (`.pgdata` on port `5434`):**
```powershell
& "C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe" -D ".pgdata" -l ".pg.log" start
```

Then generate Prisma Client, run migrations, and seed sample data:
```bash
npx prisma generate
npx prisma migrate deploy
npm run db:seed
```

### 4. Run the Development Server
```bash
# Default port 3000:
npm run dev

# Or specify port 3015 (if port 3000 is already in use):
npx next dev --turbopack -p 3015
```
Open **`http://localhost:3015`** (or `http://localhost:3000`).

---

## Available NPM Scripts

| Script | Command | Description |
| --- | --- | --- |
| `npm run dev` | `next dev --turbopack` | Start local development server |
| `npm run build` | `prisma generate && next build` | Generate Prisma Client and build production bundle |
| `npm run start` | `next start` | Start compiled production server |
| `npm run typecheck` | `tsc --noEmit` | Run strict TypeScript type checking |
| `npm run db:migrate` | `prisma migrate dev` | Create/apply development schema migrations |
| `npm run db:seed` | `tsx prisma/seed.ts` | Seed Jimma University demo accounts, vendors & items |
| `npm run db:reset` | `prisma migrate reset --force` | Wipe test transactions, re-apply migrations & re-seed |
| `npm test` | `vitest run` | Run all 21 unit + PostgreSQL integration tests |

---

## Payment Modes (`SIMULATION` vs `REAL_TEST_INTEGRATION`)

- **`SIMULATION` (Default):** Uses `SimulationOpenPaymentsAdapter` (`src/services/open-payments/simulation-adapter.ts`) and `/wallet-consent`. Every simulated screen and resource is explicitly labeled so simulation results are never mistaken for live Interledger settlement.
- **`REAL_TEST_INTEGRATION`:** Uses `RealOpenPaymentsAdapter` (`src/services/open-payments/real-adapter.ts`) powered by `@interledger/open-payments` to talk to **Rafiki Local Playground** (`Cloud Nine Wallet` & `Happy Life Bank`). Switching to `REAL_TEST_INTEGRATION` in `/admin` is guarded—it verifies Rafiki credentials and endpoint reachability before activating.

---

## Seeded Demo Accounts

| Role | Email | Password | Portal |
| --- | --- | --- | --- |
| **Student 1** | `abebe.bikila@ju.edu.et` | `Student@Jimma2026!` | `/student` |
| **Student 2** | `tigist.tadesse@ju.edu.et` | `Student@Jimma2026!` | `/student` |
| **Vendor (Cafeteria)** | `cafeteria@ju.edu.et` | `Vendor@Jimma2026!` | `/vendor` |
| **Vendor (Stationery)** | `stationery@ju.edu.et` | `Vendor@Jimma2026!` | `/vendor` |
| **Vendor (Print Hub)** | `print@ju.edu.et` | `Vendor@Jimma2026!` | `/vendor` |
| **Vendor (Mini-Market)** | `minimarket@ju.edu.et` | `Vendor@Jimma2026!` | `/vendor` |
| **Admin** | `admin@jimmapay.edu.et` | `Admin@Jimma2026!` | `/admin` |

*(One-click Judge Quick Sign-In buttons for Student, Vendor, and Admin are also available on `/login`.)*

---

## Rules for Contributors

1. **Never use JavaScript floats (`number`) for money.** Always use `BigInt` minor-unit helpers in `src/lib/money.ts`.
2. **Never bypass `verifyOrderPayment()`.** Only `src/services/verification-engine.ts` may transition an order to `PAID`, and only inside an atomic transaction claiming `consumedByOrderId`.
3. **Never commit secrets.** Keep `.env` and `.pgdata/` untracked (already configured in `.gitignore`).

---

## Further Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) — System architecture, Open Payments sequence diagrams, and database design
- [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) — Complete REST endpoint reference, schemas, and error codes
- [INTEGRATION_STATUS.md](./INTEGRATION_STATUS.md) — Open Payments test status, Rafiki setup notes, and ETB currency handling
- [DEMO_GUIDE.md](./DEMO_GUIDE.md) — Two-device QR checkout guide and 5-minute hackathon pitch script
- [DEPLOYMENT.md](./DEPLOYMENT.md) — Vercel + Managed PostgreSQL + standalone Rafiki deployment checklist
