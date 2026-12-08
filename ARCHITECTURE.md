# Architecture — JimmaPay Verify

## 1. High-Level Architecture

```mermaid
flowchart LR
    S["Student Mobile / Browser\n(QR Scanner + GNAP Redirect)"] -->|"HTTPS / API"| NEXT["Next.js App Router\n(UI + Protected API Routes)"]
    V["Vendor POS / Browser\n(Order + QR + Reconciliation)"] -->|"HTTPS / API"| NEXT
    A["Admin Console\n(Approvals + Audit + Health)"] -->|"HTTPS / API"| NEXT

    NEXT --> AUTH["Auth & RBAC\n(jose JWT + bcryptjs + CSRF + Rate Limit)"]
    NEXT --> VERIFY["Payment Verification Engine\n(9-Point Atomic Invariant)"]
    NEXT --> ROUTER["Open Payments Provider Router"]

    ROUTER -->|"PAYMENT_MODE=REAL_TEST_INTEGRATION"| REAL["@interledger/open-payments\n(Rafiki Cloud Nine / Happy Life Bank)"]
    ROUTER -->|"PAYMENT_MODE=SIMULATION"| SIM["Simulation Adapter\n(Clearly Labeled Demo Mode)"]

    REAL -->|"Signed Webhooks\n(X-Rafiki-Webhook-Signature)"| WH["/api/webhooks/rafiki"]
    WH -->|"Triggers Verification"| VERIFY

    VERIFY --> PG[("PostgreSQL 18\n(Prisma ORM + BigInt Minor Units)")]
    NEXT --> PG
```

---

## 2. End-to-End QR Payment Sequence

```mermaid
sequenceDiagram
    autonumber
    participant V as Campus Vendor
    participant JP as JimmaPay Backend & DB
    participant VR as Vendor Wallet (Happy Life Bank / Sim)
    participant S as Student Device
    participant SW as Student Wallet (Cloud Nine / Sim)

    V->>JP: POST /api/orders (title, ETB amount)
    JP->>VR: Create IncomingPayment (externalRef = orderReference)
    VR-->>JP: IncomingPayment ID + accessToken
    JP->>JP: Persist Order (AWAITING_PAYMENT) + QR token
    JP-->>V: Display QR Code & Order Reference

    S->>JP: Scan QR -> GET /api/payment-requests/[token]
    JP-->>S: Verified Vendor Info + Display & Settlement Amounts

    S->>JP: POST /api/orders/[id]/quote
    JP->>SW: Create Quote (receiver = IncomingPayment ID)
    SW-->>JP: Quote (debitAmount, receiveAmount, expiresAt)
    JP-->>S: Show Quote Review

    S->>JP: POST /api/orders/[id]/authorize
    JP->>SW: GNAP Grant Request (outgoing-payment, interact redirect)
    SW-->>S: Redirect to Wallet Consent UI
    S->>SW: Approve Consent (no PIN stored in JimmaPay)
    SW-->>S: Redirect Callback with interact_ref

    S->>JP: POST /api/orders/[id]/submit (Idempotency-Key)
    JP->>SW: GNAP Continue Grant -> Scoped Access Token
    JP->>SW: Create OutgoingPayment (quoteId)
    SW-->>JP: OutgoingPayment submitted

    Note over JP,VR: CRITICAL VERIFICATION GATE
    JP->>VR: Independently GET IncomingPayment
    VR-->>JP: receivedAmount, assetCode, assetScale, completed, metadata
    JP->>JP: Evaluate 9 Rules + Atomic DB Lock (consumedByOrderId)
    JP-->>V: Order Status = PAID (or NOT_CONFIRMED / PARTIAL / FAILED)
    JP-->>S: Verified Digital Receipt
```

---

## 3. Application Modules

1. **`src/lib/money.ts`**: Exact integer minor-unit arithmetic using `BigInt` (`parseDecimalToMinor`, `formatMinorToDecimal`, `normalizeToScale`, `convertEtbToTestUsdMinor`). Zero IEEE-754 floating-point math.
2. **`src/lib/status-machine.ts`**: Enforces permitted transitions across all 14 statuses (`CREATED`, `AWAITING_PAYMENT`, `PAYMENT_PENDING`, `AUTHORIZATION_REQUIRED`, `AUTHORIZED`, `PROCESSING`, `PAID`, `PARTIAL`, `DECLINED`, `FAILED`, `EXPIRED`, `NOT_CONFIRMED`, `REFUND_PENDING`, `REFUNDED`).
3. **`src/lib/auth.ts`, `rate-limit.ts`, `idempotency.ts`, `audit.ts`**: Server-side RBAC (`STUDENT`, `VENDOR`, `ADMIN`), HTTP-only `SameSite=Lax` JWT cookies, sliding-window rate limiter, SHA-256 request-hash idempotency store, and immutable `AuditLog`.
4. **`src/services/open-payments/`**:
   - `payment-pointer.ts`: Resolves `$host/path` pointers to `https://` wallet address URLs and `.well-known/pay`.
   - `real-adapter.ts`: Genuine `@interledger/open-payments` client using `createUnauthenticatedClient` and `createAuthenticatedClient`.
   - `simulation-adapter.ts`: Isolated simulation adapter supporting all 10 test/failure scenarios.
   - `provider.ts`: Mode router reading `SystemConfig.activePaymentMode`.
5. **`src/services/verification-engine.ts`**: Independent 9-rule evaluator (`evaluateVerificationRules` + `verifyOrderPayment`) with atomic PostgreSQL row claiming (`consumedByOrderId` & `consumedIncomingPaymentId`).
6. **`src/services/webhook-service.ts`**: HMAC-SHA256 `X-Rafiki-Webhook-Signature` timing-safe validator, replay-protected `WebhookEvent` persistence, and trigger for independent verification.

---

## 4. Database Entity Relationships

Core tables in PostgreSQL (`prisma/schema.prisma`):
- **Identity & Actors**: `User` ↔ `StudentProfile`, `User` → `Vendor` → `VendorProduct`, `Vendor` ↔ `VendorWallet` ↔ `WalletAddress`.
- **Commerce & Protocol**: `Order` → `PaymentRequest`, `Order` → `IncomingPayment` → `Quote` → `OutgoingPayment`, `AuthorizationSession`.
- **Verification & Security**: `VerificationAttempt`, `VerificationLog`, `WebhookEvent`, `AuditLog`, `IdempotencyRecord`, `SystemConfig`.

All monetary fields (`displayAmountMinor`, `settlementAmountMinor`, `incomingAmountMinor`, `receivedAmountMinor`, `debitAmountMinor`, `receiveAmountMinor`, `sentAmountMinor`, `feeAmountMinor`) are stored as PostgreSQL `BIGINT` minor units alongside explicit `assetCode` and `assetScale`.
