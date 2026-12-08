# Deployment Guide — JimmaPay Verify

## 1. Architecture Separation

JimmaPay Verify consists of two independently deployable tiers:
1. **Application Tier (Next.js App Router + PostgreSQL):** Deployable on **Vercel** + Managed PostgreSQL (Neon, Supabase, RDS, or Railway).
2. **Payment Infrastructure Tier (Rafiki / Open Payments Node):** Must be deployed separately on container/VM infrastructure (Docker Compose, Kubernetes, Fly.io, or AWS ECS). **Do not attempt to run Rafiki inside Vercel serverless functions**, as Rafiki requires persistent background workers, ILP connector state, Redis, and TigerBeetle/PostgreSQL.

---

## 2. Environment Variables

Configure the following variables in Vercel / production environment:

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string (`?sslmode=require` in production) |
| `SESSION_SECRET` | Yes | 64+ char cryptographically random hex string for JWT signing |
| `APP_URL` | Yes | Public HTTPS origin (e.g. `https://verify.jimmapay.et`) |
| `PAYMENT_MODE` | Yes | `SIMULATION` (demo) or `REAL_TEST_INTEGRATION` (Rafiki) |
| `RAFIKI_CLIENT_WALLET_ADDRESS` | For real mode | Client wallet URL on Rafiki |
| `RAFIKI_CLIENT_KEY_ID` | For real mode | Public JWK `kid` registered on the client wallet |
| `RAFIKI_CLIENT_PRIVATE_KEY` | For real mode | Ed25519 private key PEM (never commit to Git) |
| `RAFIKI_WEBHOOK_SECRET` | For webhooks | Shared HMAC-SHA256 secret matching Rafiki's `SIGNATURE_SECRET` |
| `RAFIKI_WEBHOOK_TOLERANCE_SECONDS` | Optional | Replay timestamp tolerance (default `300`) |

---

## 3. Managed PostgreSQL & Migrations

1. Provision a managed PostgreSQL 16+ database.
2. Apply migrations during CI/CD build:
   ```bash
   npx prisma migrate deploy
   ```
3. Optionally seed demo university vendors in staging:
   ```bash
   npm run db:seed
   ```

---

## 4. Vercel Deployment (Next.js App)

1. Connect the repository to Vercel.
2. Build command: `npx prisma generate && npm run build`
3. Set all environment variables above in Vercel Project Settings.
4. Verify `/api/health` returns `status: "ok"` and `database.healthy: true`.

---

## 5. Rafiki Infrastructure Deployment (Separate Host)

To connect live test or production Open Payments wallets:
1. Deploy the official `interledger/rafiki` stack via Docker Compose or Helm on a dedicated VM/cluster with TLS (HTTPS) termination (Open Payments requires HTTPS wallet addresses in production).
2. Configure Rafiki's `WEBHOOK_URL` to `https://<your-app-domain>/api/webhooks/rafiki` and set `SIGNATURE_SECRET` equal to `RAFIKI_WEBHOOK_SECRET`.
3. Configure `RAFIKI_CLIENT_WALLET_ADDRESS`, `RAFIKI_CLIENT_KEY_ID`, and `RAFIKI_CLIENT_PRIVATE_KEY` in the Next.js environment.
4. Switch `activePaymentMode` to `REAL_TEST_INTEGRATION` in `/admin`.

---

## 6. Production Security Checklist

- [ ] Replace `SESSION_SECRET` and `RAFIKI_WEBHOOK_SECRET` with high-entropy secrets.
- [ ] Enforce HTTPS (`Strict-Transport-Security`) and `NODE_ENV=production` so session cookies set `Secure`.
- [ ] Disable or restrict `/api/demo/run-scenario` in production environments if handling real funds.
- [ ] Enable database automated backups and connection pooling (e.g. PgBouncer).
- [ ] Monitor `AuditLog` for `UNAUTHORIZED_STATUS_MODIFICATION_BLOCKED` and `WebhookEvent` signature failures.
