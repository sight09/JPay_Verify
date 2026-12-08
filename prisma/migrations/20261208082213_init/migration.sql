-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('STUDENT', 'VENDOR', 'ADMIN');

-- CreateEnum
CREATE TYPE "VendorStatus" AS ENUM ('PENDING', 'APPROVED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "PaymentMode" AS ENUM ('SIMULATION', 'REAL_TEST_INTEGRATION');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('CREATED', 'AWAITING_PAYMENT', 'PAYMENT_PENDING', 'AUTHORIZATION_REQUIRED', 'AUTHORIZED', 'PROCESSING', 'PAID', 'PARTIAL', 'DECLINED', 'FAILED', 'EXPIRED', 'NOT_CONFIRMED', 'REFUND_PENDING', 'REFUNDED');

-- CreateEnum
CREATE TYPE "VerificationOutcome" AS ENUM ('CONFIRMED', 'NOT_CONFIRMED', 'REJECTED_AMOUNT_MISMATCH', 'REJECTED_CURRENCY_MISMATCH', 'REJECTED_VENDOR_MISMATCH', 'REJECTED_ALREADY_CONSUMED', 'REJECTED_EXPIRED', 'REJECTED_NOT_COMPLETED', 'REJECTED_UNOWNED_RESOURCE');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'STUDENT',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "studentIdNumber" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "campus" TEXT NOT NULL DEFAULT 'Jimma University Main Campus',
    "phoneNumber" TEXT,
    "defaultWalletId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Vendor" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "businessName" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "campusLocation" TEXT NOT NULL,
    "description" TEXT,
    "status" "VendorStatus" NOT NULL DEFAULT 'PENDING',
    "settlementLabel" TEXT NOT NULL DEFAULT 'Campus Verified Merchant',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Vendor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VendorProduct" (
    "id" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "priceMinor" BIGINT NOT NULL,
    "assetCode" TEXT NOT NULL DEFAULT 'ETB',
    "assetScale" INTEGER NOT NULL DEFAULT 2,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VendorProduct_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WalletAddress" (
    "id" TEXT NOT NULL,
    "paymentPointer" TEXT NOT NULL,
    "walletAddressUrl" TEXT NOT NULL,
    "providerName" TEXT NOT NULL,
    "assetCode" TEXT NOT NULL,
    "assetScale" INTEGER NOT NULL,
    "authServerUrl" TEXT NOT NULL,
    "resourceServerUrl" TEXT NOT NULL,
    "publicName" TEXT,
    "isSimulated" BOOLEAN NOT NULL DEFAULT false,
    "simulatedBalanceMinor" BIGINT NOT NULL DEFAULT 0,
    "lastDiscoveredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WalletAddress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VendorWallet" (
    "id" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "walletAddressId" TEXT NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT true,
    "isVerified" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VendorWallet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" TEXT NOT NULL,
    "orderReference" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "studentUserId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "displayAmountMinor" BIGINT NOT NULL,
    "displayCurrency" TEXT NOT NULL DEFAULT 'ETB',
    "displayScale" INTEGER NOT NULL DEFAULT 2,
    "settlementAmountMinor" BIGINT NOT NULL,
    "settlementAssetCode" TEXT NOT NULL DEFAULT 'USD',
    "settlementAssetScale" INTEGER NOT NULL DEFAULT 2,
    "status" "PaymentStatus" NOT NULL DEFAULT 'CREATED',
    "paymentMode" "PaymentMode" NOT NULL DEFAULT 'SIMULATION',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "paidAt" TIMESTAMP(3),
    "consumedIncomingPaymentId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentRequest" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "qrPayload" TEXT NOT NULL,
    "paymentUrl" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "scanCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IncomingPayment" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "walletAddressId" TEXT NOT NULL,
    "openPaymentsResourceId" TEXT NOT NULL,
    "resourceServerUrl" TEXT NOT NULL,
    "incomingAmountMinor" BIGINT NOT NULL,
    "receivedAmountMinor" BIGINT NOT NULL DEFAULT 0,
    "assetCode" TEXT NOT NULL,
    "assetScale" INTEGER NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "expiresAt" TIMESTAMP(3),
    "externalRef" TEXT,
    "accessTokenEncrypted" TEXT,
    "rawResource" JSONB,
    "consumedByOrderId" TEXT,
    "lastCheckedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IncomingPayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Quote" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "incomingPaymentId" TEXT NOT NULL,
    "senderWalletId" TEXT NOT NULL,
    "openPaymentsQuoteId" TEXT NOT NULL,
    "debitAmountMinor" BIGINT NOT NULL,
    "debitAssetCode" TEXT NOT NULL,
    "debitAssetScale" INTEGER NOT NULL,
    "receiveAmountMinor" BIGINT NOT NULL,
    "receiveAssetCode" TEXT NOT NULL,
    "receiveAssetScale" INTEGER NOT NULL,
    "feeAmountMinor" BIGINT,
    "exchangeRateDisplay" TEXT,
    "expiresAt" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "rawResource" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Quote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuthorizationSession" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "quoteId" TEXT NOT NULL,
    "userId" TEXT,
    "senderWalletId" TEXT NOT NULL,
    "authServerUrl" TEXT NOT NULL,
    "nonce" TEXT NOT NULL,
    "interactRef" TEXT,
    "continueUri" TEXT,
    "continueToken" TEXT,
    "redirectUri" TEXT,
    "accessToken" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING_INTERACTION',
    "expiresAt" TIMESTAMP(3),
    "rawGrantResponse" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AuthorizationSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OutgoingPayment" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "quoteId" TEXT NOT NULL,
    "senderWalletId" TEXT NOT NULL,
    "openPaymentsResourceId" TEXT NOT NULL,
    "debitAmountMinor" BIGINT NOT NULL,
    "sentAmountMinor" BIGINT NOT NULL DEFAULT 0,
    "debitAssetCode" TEXT NOT NULL,
    "debitAssetScale" INTEGER NOT NULL,
    "receiveAmountMinor" BIGINT NOT NULL,
    "receiveAssetCode" TEXT NOT NULL,
    "receiveAssetScale" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
    "failed" BOOLEAN NOT NULL DEFAULT false,
    "failureReason" TEXT,
    "idempotencyKey" TEXT,
    "rawResource" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OutgoingPayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WebhookEvent" (
    "id" TEXT NOT NULL,
    "externalEventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "resourceId" TEXT,
    "signatureHeader" TEXT,
    "signatureValid" BOOLEAN NOT NULL DEFAULT false,
    "payload" JSONB NOT NULL,
    "processed" BOOLEAN NOT NULL DEFAULT false,
    "processingError" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),

    CONSTRAINT "WebhookEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationAttempt" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "incomingPaymentId" TEXT,
    "triggerSource" TEXT NOT NULL,
    "outcome" "VerificationOutcome" NOT NULL,
    "expectedAmountMinor" BIGINT NOT NULL,
    "observedAmountMinor" BIGINT NOT NULL,
    "expectedCurrency" TEXT NOT NULL,
    "observedCurrency" TEXT,
    "vendorMatched" BOOLEAN NOT NULL,
    "resourceMatched" BOOLEAN NOT NULL,
    "notPreviouslyConsumed" BOOLEAN NOT NULL,
    "notExpired" BOOLEAN NOT NULL,
    "incomingCompleted" BOOLEAN NOT NULL,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VerificationAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationLog" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "step" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "evidence" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VerificationLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorUserId" TEXT,
    "actorRole" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "previousState" TEXT,
    "newState" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IdempotencyRecord" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "statusCode" INTEGER NOT NULL,
    "responseBody" JSONB NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IdempotencyRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SystemConfig" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "activePaymentMode" "PaymentMode" NOT NULL DEFAULT 'SIMULATION',
    "etbToUsdRateMilli" INTEGER NOT NULL DEFAULT 8,
    "defaultExpiryMins" INTEGER NOT NULL DEFAULT 15,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemConfig_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE INDEX "User_email_idx" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "StudentProfile_userId_key" ON "StudentProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "StudentProfile_studentIdNumber_key" ON "StudentProfile"("studentIdNumber");

-- CreateIndex
CREATE INDEX "StudentProfile_studentIdNumber_idx" ON "StudentProfile"("studentIdNumber");

-- CreateIndex
CREATE INDEX "Vendor_status_idx" ON "Vendor"("status");

-- CreateIndex
CREATE INDEX "Vendor_ownerId_idx" ON "Vendor"("ownerId");

-- CreateIndex
CREATE INDEX "VendorProduct_vendorId_idx" ON "VendorProduct"("vendorId");

-- CreateIndex
CREATE UNIQUE INDEX "WalletAddress_paymentPointer_key" ON "WalletAddress"("paymentPointer");

-- CreateIndex
CREATE UNIQUE INDEX "WalletAddress_walletAddressUrl_key" ON "WalletAddress"("walletAddressUrl");

-- CreateIndex
CREATE INDEX "WalletAddress_walletAddressUrl_idx" ON "WalletAddress"("walletAddressUrl");

-- CreateIndex
CREATE INDEX "VendorWallet_vendorId_idx" ON "VendorWallet"("vendorId");

-- CreateIndex
CREATE UNIQUE INDEX "VendorWallet_vendorId_walletAddressId_key" ON "VendorWallet"("vendorId", "walletAddressId");

-- CreateIndex
CREATE UNIQUE INDEX "Order_orderReference_key" ON "Order"("orderReference");

-- CreateIndex
CREATE UNIQUE INDEX "Order_consumedIncomingPaymentId_key" ON "Order"("consumedIncomingPaymentId");

-- CreateIndex
CREATE INDEX "Order_vendorId_status_idx" ON "Order"("vendorId", "status");

-- CreateIndex
CREATE INDEX "Order_studentUserId_idx" ON "Order"("studentUserId");

-- CreateIndex
CREATE INDEX "Order_orderReference_idx" ON "Order"("orderReference");

-- CreateIndex
CREATE INDEX "Order_status_expiresAt_idx" ON "Order"("status", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentRequest_token_key" ON "PaymentRequest"("token");

-- CreateIndex
CREATE INDEX "PaymentRequest_token_idx" ON "PaymentRequest"("token");

-- CreateIndex
CREATE INDEX "PaymentRequest_orderId_idx" ON "PaymentRequest"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "IncomingPayment_openPaymentsResourceId_key" ON "IncomingPayment"("openPaymentsResourceId");

-- CreateIndex
CREATE UNIQUE INDEX "IncomingPayment_consumedByOrderId_key" ON "IncomingPayment"("consumedByOrderId");

-- CreateIndex
CREATE INDEX "IncomingPayment_orderId_idx" ON "IncomingPayment"("orderId");

-- CreateIndex
CREATE INDEX "IncomingPayment_vendorId_idx" ON "IncomingPayment"("vendorId");

-- CreateIndex
CREATE INDEX "IncomingPayment_openPaymentsResourceId_idx" ON "IncomingPayment"("openPaymentsResourceId");

-- CreateIndex
CREATE UNIQUE INDEX "Quote_openPaymentsQuoteId_key" ON "Quote"("openPaymentsQuoteId");

-- CreateIndex
CREATE INDEX "Quote_orderId_idx" ON "Quote"("orderId");

-- CreateIndex
CREATE INDEX "Quote_openPaymentsQuoteId_idx" ON "Quote"("openPaymentsQuoteId");

-- CreateIndex
CREATE UNIQUE INDEX "AuthorizationSession_nonce_key" ON "AuthorizationSession"("nonce");

-- CreateIndex
CREATE INDEX "AuthorizationSession_orderId_idx" ON "AuthorizationSession"("orderId");

-- CreateIndex
CREATE INDEX "AuthorizationSession_nonce_idx" ON "AuthorizationSession"("nonce");

-- CreateIndex
CREATE UNIQUE INDEX "OutgoingPayment_openPaymentsResourceId_key" ON "OutgoingPayment"("openPaymentsResourceId");

-- CreateIndex
CREATE UNIQUE INDEX "OutgoingPayment_idempotencyKey_key" ON "OutgoingPayment"("idempotencyKey");

-- CreateIndex
CREATE INDEX "OutgoingPayment_orderId_idx" ON "OutgoingPayment"("orderId");

-- CreateIndex
CREATE INDEX "OutgoingPayment_openPaymentsResourceId_idx" ON "OutgoingPayment"("openPaymentsResourceId");

-- CreateIndex
CREATE UNIQUE INDEX "WebhookEvent_externalEventId_key" ON "WebhookEvent"("externalEventId");

-- CreateIndex
CREATE INDEX "WebhookEvent_eventType_idx" ON "WebhookEvent"("eventType");

-- CreateIndex
CREATE INDEX "WebhookEvent_resourceId_idx" ON "WebhookEvent"("resourceId");

-- CreateIndex
CREATE INDEX "WebhookEvent_processed_idx" ON "WebhookEvent"("processed");

-- CreateIndex
CREATE INDEX "VerificationAttempt_orderId_idx" ON "VerificationAttempt"("orderId");

-- CreateIndex
CREATE INDEX "VerificationAttempt_outcome_idx" ON "VerificationAttempt"("outcome");

-- CreateIndex
CREATE INDEX "VerificationLog_orderId_idx" ON "VerificationLog"("orderId");

-- CreateIndex
CREATE INDEX "VerificationLog_createdAt_idx" ON "VerificationLog"("createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "AuditLog_actorUserId_idx" ON "AuditLog"("actorUserId");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "IdempotencyRecord_key_key" ON "IdempotencyRecord"("key");

-- CreateIndex
CREATE INDEX "IdempotencyRecord_expiresAt_idx" ON "IdempotencyRecord"("expiresAt");

-- AddForeignKey
ALTER TABLE "StudentProfile" ADD CONSTRAINT "StudentProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentProfile" ADD CONSTRAINT "StudentProfile_defaultWalletId_fkey" FOREIGN KEY ("defaultWalletId") REFERENCES "WalletAddress"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vendor" ADD CONSTRAINT "Vendor_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VendorProduct" ADD CONSTRAINT "VendorProduct_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VendorWallet" ADD CONSTRAINT "VendorWallet_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VendorWallet" ADD CONSTRAINT "VendorWallet_walletAddressId_fkey" FOREIGN KEY ("walletAddressId") REFERENCES "WalletAddress"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_studentUserId_fkey" FOREIGN KEY ("studentUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentRequest" ADD CONSTRAINT "PaymentRequest_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncomingPayment" ADD CONSTRAINT "IncomingPayment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncomingPayment" ADD CONSTRAINT "IncomingPayment_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncomingPayment" ADD CONSTRAINT "IncomingPayment_walletAddressId_fkey" FOREIGN KEY ("walletAddressId") REFERENCES "WalletAddress"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quote" ADD CONSTRAINT "Quote_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quote" ADD CONSTRAINT "Quote_incomingPaymentId_fkey" FOREIGN KEY ("incomingPaymentId") REFERENCES "IncomingPayment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quote" ADD CONSTRAINT "Quote_senderWalletId_fkey" FOREIGN KEY ("senderWalletId") REFERENCES "WalletAddress"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuthorizationSession" ADD CONSTRAINT "AuthorizationSession_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuthorizationSession" ADD CONSTRAINT "AuthorizationSession_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "Quote"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuthorizationSession" ADD CONSTRAINT "AuthorizationSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuthorizationSession" ADD CONSTRAINT "AuthorizationSession_senderWalletId_fkey" FOREIGN KEY ("senderWalletId") REFERENCES "WalletAddress"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutgoingPayment" ADD CONSTRAINT "OutgoingPayment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutgoingPayment" ADD CONSTRAINT "OutgoingPayment_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "Quote"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutgoingPayment" ADD CONSTRAINT "OutgoingPayment_senderWalletId_fkey" FOREIGN KEY ("senderWalletId") REFERENCES "WalletAddress"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationAttempt" ADD CONSTRAINT "VerificationAttempt_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationAttempt" ADD CONSTRAINT "VerificationAttempt_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationAttempt" ADD CONSTRAINT "VerificationAttempt_incomingPaymentId_fkey" FOREIGN KEY ("incomingPaymentId") REFERENCES "IncomingPayment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationLog" ADD CONSTRAINT "VerificationLog_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationLog" ADD CONSTRAINT "VerificationLog_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
