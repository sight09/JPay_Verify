import {
  PaymentStatus,
  Prisma,
  VerificationOutcome,
} from '@prisma/client';
import { recordAuditLog } from '@/lib/audit';
import { normalizeToScale } from '@/lib/money';
import { prisma } from '@/lib/prisma';
import { assertValidTransition } from '@/lib/status-machine';
import { getPaymentAdapter } from './open-payments/provider';
import { ProviderIncomingPayment, SimulationScenario } from './open-payments/types';

export interface VerificationResult {
  verified: boolean;
  orderId: string;
  orderReference: string;
  previousStatus: PaymentStatus;
  newStatus: PaymentStatus;
  outcome: VerificationOutcome;
  message: string;
  checks: {
    vendorMatched: boolean;
    resourceMatched: boolean;
    amountMatched: boolean;
    currencyMatched: boolean;
    referenceMatched: boolean;
    incomingCompleted: boolean;
    notPreviouslyConsumed: boolean;
    notExpired: boolean;
  };
  observedAmountMinor: string;
  expectedAmountMinor: string;
  observedCurrency: string | null;
  expectedCurrency: string;
}

/**
 * Pure rule evaluator for independent incoming payment verification.
 * Exposed for both runtime verification and deterministic unit testing.
 */
export function evaluateVerificationRules(params: {
  order: {
    id: string;
    orderReference: string;
    vendorId: string;
    settlementAmountMinor: bigint;
    settlementAssetCode: string;
    settlementAssetScale: number;
    expiresAt: Date;
    status: PaymentStatus;
    consumedIncomingPaymentId: string | null;
  };
  incomingRecord: {
    id: string;
    orderId: string;
    vendorId: string;
    openPaymentsResourceId: string;
    externalRef: string | null;
    consumedByOrderId: string | null;
  };
  vendorWalletUrls: string[];
  liveIncoming: ProviderIncomingPayment;
  now?: Date;
}): {
  outcome: VerificationOutcome;
  nextStatus: PaymentStatus;
  message: string;
  observedAmountMinor: bigint;
  observedCurrency: string;
  checks: VerificationResult['checks'];
} {
  const now = params.now ?? new Date();
  const { order, incomingRecord, vendorWalletUrls, liveIncoming } = params;

  const vendorMatched =
    incomingRecord.vendorId === order.vendorId &&
    vendorWalletUrls.includes(liveIncoming.walletAddress);

  const resourceMatched =
    incomingRecord.orderId === order.id &&
    liveIncoming.id === incomingRecord.openPaymentsResourceId;

  const notExpired = order.expiresAt.getTime() > now.getTime();

  const notPreviouslyConsumed =
    (incomingRecord.consumedByOrderId === null ||
      incomingRecord.consumedByOrderId === order.id) &&
    (order.consumedIncomingPaymentId === null ||
      order.consumedIncomingPaymentId === incomingRecord.id);

  const liveExternalRef =
    typeof liveIncoming.metadata?.externalRef === 'string'
      ? liveIncoming.metadata.externalRef
      : incomingRecord.externalRef;
  const referenceMatched =
    liveExternalRef === null || liveExternalRef === order.orderReference;

  const observedCurrency = liveIncoming.receivedAmount.assetCode;
  const currencyMatched = observedCurrency === order.settlementAssetCode;

  let observedAmountMinor = BigInt(liveIncoming.receivedAmount.value || '0');
  if (
    currencyMatched &&
    liveIncoming.receivedAmount.assetScale !== order.settlementAssetScale
  ) {
    try {
      observedAmountMinor = normalizeToScale(
        observedAmountMinor,
        liveIncoming.receivedAmount.assetScale,
        order.settlementAssetScale
      );
    } catch {
      return {
        outcome: 'REJECTED_CURRENCY_MISMATCH',
        nextStatus: 'FAILED',
        message: 'Incoming payment asset scale cannot be reconciled without rounding loss',
        observedAmountMinor,
        observedCurrency,
        checks: {
          vendorMatched,
          resourceMatched,
          amountMatched: false,
          currencyMatched: false,
          referenceMatched,
          incomingCompleted: liveIncoming.completed,
          notPreviouslyConsumed,
          notExpired,
        },
      };
    }
  }

  const amountMatched = observedAmountMinor >= order.settlementAmountMinor;
  const isPartial =
    observedAmountMinor > 0n &&
    observedAmountMinor < order.settlementAmountMinor;
  const incomingCompleted = liveIncoming.completed;

  const checks: VerificationResult['checks'] = {
    vendorMatched,
    resourceMatched,
    amountMatched,
    currencyMatched,
    referenceMatched,
    incomingCompleted,
    notPreviouslyConsumed,
    notExpired,
  };

  if (!vendorMatched) {
    return {
      outcome: 'REJECTED_VENDOR_MISMATCH',
      nextStatus: 'FAILED',
      message: 'Incoming payment wallet does not belong to the order vendor',
      observedAmountMinor,
      observedCurrency,
      checks,
    };
  }

  if (!resourceMatched) {
    return {
      outcome: 'REJECTED_UNOWNED_RESOURCE',
      nextStatus: 'FAILED',
      message: 'Incoming payment resource does not match order mapping',
      observedAmountMinor,
      observedCurrency,
      checks,
    };
  }

  if (!notPreviouslyConsumed) {
    return {
      outcome: 'REJECTED_ALREADY_CONSUMED',
      nextStatus: 'FAILED',
      message: 'Incoming payment resource was already consumed by another order',
      observedAmountMinor,
      observedCurrency,
      checks,
    };
  }

  if (!notExpired) {
    return {
      outcome: 'REJECTED_EXPIRED',
      nextStatus: 'EXPIRED',
      message: 'Order expired before incoming payment could be verified',
      observedAmountMinor,
      observedCurrency,
      checks,
    };
  }

  if (!referenceMatched) {
    return {
      outcome: 'REJECTED_UNOWNED_RESOURCE',
      nextStatus: 'FAILED',
      message: 'Incoming payment externalRef does not match orderReference',
      observedAmountMinor,
      observedCurrency,
      checks,
    };
  }

  if (!currencyMatched) {
    return {
      outcome: 'REJECTED_CURRENCY_MISMATCH',
      nextStatus: 'FAILED',
      message: `Currency mismatch: expected ${order.settlementAssetCode}, received ${observedCurrency}`,
      observedAmountMinor,
      observedCurrency,
      checks,
    };
  }

  if (isPartial) {
    return {
      outcome: 'REJECTED_AMOUNT_MISMATCH',
      nextStatus: 'PARTIAL',
      message: `Partial payment received (${observedAmountMinor.toString()} < ${order.settlementAmountMinor.toString()})`,
      observedAmountMinor,
      observedCurrency,
      checks,
    };
  }

  if (!amountMatched) {
    if (!incomingCompleted && observedAmountMinor === 0n) {
      return {
        outcome: 'REJECTED_NOT_COMPLETED',
        nextStatus:
          order.status === 'CREATED' || order.status === 'AWAITING_PAYMENT'
            ? 'AWAITING_PAYMENT'
            : 'PAYMENT_PENDING',
        message: 'Vendor incoming payment has not received funds yet',
        observedAmountMinor,
        observedCurrency,
        checks,
      };
    }
    return {
      outcome: 'REJECTED_AMOUNT_MISMATCH',
      nextStatus: 'FAILED',
      message: `Amount mismatch: expected ${order.settlementAmountMinor.toString()}, received ${observedAmountMinor.toString()}`,
      observedAmountMinor,
      observedCurrency,
      checks,
    };
  }

  if (!incomingCompleted) {
    return {
      outcome: 'REJECTED_NOT_COMPLETED',
      nextStatus: 'PAYMENT_PENDING',
      message: 'Incoming payment is not yet marked completed by the vendor wallet server',
      observedAmountMinor,
      observedCurrency,
      checks,
    };
  }

  return {
    outcome: 'CONFIRMED',
    nextStatus: 'PAID',
    message: 'Vendor incoming payment independently verified against Open Payments resource server',
    observedAmountMinor,
    observedCurrency,
    checks,
  };
}

/**
 * Core Payment Verification Engine.
 * Independently queries the vendor-side Incoming Payment resource, evaluates all
 * verification invariants, and atomically transitions the order to PAID only
 * when every check passes.
 */
export async function verifyOrderPayment(params: {
  orderId: string;
  triggerSource: 'MANUAL' | 'WEBHOOK' | 'STUDENT_RETURN' | 'POLLING' | 'DEMO';
  actorUserId?: string | null;
  actorRole?: string | null;
  scenario?: SimulationScenario;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<VerificationResult> {
  const order = await prisma.order.findUnique({
    where: { id: params.orderId },
    include: {
      vendor: {
        include: {
          wallets: { include: { walletAddress: true } },
        },
      },
      incomingPayments: {
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
    },
  });

  if (!order) {
    throw new Error(`Order not found: ${params.orderId}`);
  }

  const incomingRecord = order.incomingPayments[0];
  if (!incomingRecord) {
    throw new Error(`Order ${order.orderReference} has no vendor incoming payment resource`);
  }

  if (order.status === 'PAID') {
    return {
      verified: true,
      orderId: order.id,
      orderReference: order.orderReference,
      previousStatus: 'PAID',
      newStatus: 'PAID',
      outcome: 'CONFIRMED',
      message: 'Order already verified and PAID',
      checks: {
        vendorMatched: true,
        resourceMatched: true,
        amountMatched: true,
        currencyMatched: true,
        referenceMatched: true,
        incomingCompleted: true,
        notPreviouslyConsumed: true,
        notExpired: true,
      },
      observedAmountMinor: incomingRecord.receivedAmountMinor.toString(),
      expectedAmountMinor: order.settlementAmountMinor.toString(),
      observedCurrency: incomingRecord.assetCode,
      expectedCurrency: order.settlementAssetCode,
    };
  }

  const adapter = getPaymentAdapter(order.paymentMode);
  const vendorWalletUrls = order.vendor.wallets.map(
    (w) => w.walletAddress.walletAddressUrl
  );

  let liveIncoming: ProviderIncomingPayment;
  try {
    liveIncoming = await adapter.getIncomingPayment({
      incomingPaymentId: incomingRecord.openPaymentsResourceId,
      accessToken: incomingRecord.accessTokenEncrypted,
      scenario: params.scenario,
    });
  } catch (err) {
    const errMsg =
      err instanceof Error ? err.message : 'Unable to reach vendor wallet resource server';

    const previousStatus = order.status;
    const targetStatus: PaymentStatus =
      previousStatus === 'EXPIRED' || previousStatus === 'REFUNDED'
        ? previousStatus
        : 'NOT_CONFIRMED';

    await prisma.$transaction(async (tx) => {
      if (targetStatus !== previousStatus) {
        assertValidTransition(previousStatus, targetStatus);
        await tx.order.update({
          where: { id: order.id },
          data: { status: targetStatus },
        });
      }

      await tx.verificationAttempt.create({
        data: {
          orderId: order.id,
          vendorId: order.vendorId,
          incomingPaymentId: incomingRecord.id,
          triggerSource: params.triggerSource,
          outcome: 'NOT_CONFIRMED',
          expectedAmountMinor: order.settlementAmountMinor,
          observedAmountMinor: incomingRecord.receivedAmountMinor,
          expectedCurrency: order.settlementAssetCode,
          observedCurrency: incomingRecord.assetCode,
          vendorMatched: false,
          resourceMatched: false,
          notPreviouslyConsumed: true,
          notExpired: order.expiresAt.getTime() > Date.now(),
          incomingCompleted: false,
          details: { error: errMsg },
        },
      });

      await tx.verificationLog.create({
        data: {
          orderId: order.id,
          vendorId: order.vendorId,
          step: 'INCOMING_PAYMENT_FETCH',
          status: 'FAIL',
          message: `Independent verification could not reach vendor resource server: ${errMsg}`,
          evidence: { error: errMsg, triggerSource: params.triggerSource },
        },
      });

      await recordAuditLog(
        {
          actorUserId: params.actorUserId ?? null,
          actorRole: params.actorRole ?? 'SYSTEM_VERIFIER',
          action: 'ORDER_VERIFICATION_NOT_CONFIRMED',
          entityType: 'Order',
          entityId: order.id,
          previousState: previousStatus,
          newState: targetStatus,
          ipAddress: params.ipAddress,
          userAgent: params.userAgent,
          metadata: { error: errMsg, triggerSource: params.triggerSource },
        },
        tx
      );
    });

    return {
      verified: false,
      orderId: order.id,
      orderReference: order.orderReference,
      previousStatus,
      newStatus: targetStatus,
      outcome: 'NOT_CONFIRMED',
      message: `NOT_CONFIRMED: ${errMsg}`,
      checks: {
        vendorMatched: false,
        resourceMatched: false,
        amountMatched: false,
        currencyMatched: false,
        referenceMatched: false,
        incomingCompleted: false,
        notPreviouslyConsumed: true,
        notExpired: order.expiresAt.getTime() > Date.now(),
      },
      observedAmountMinor: incomingRecord.receivedAmountMinor.toString(),
      expectedAmountMinor: order.settlementAmountMinor.toString(),
      observedCurrency: incomingRecord.assetCode,
      expectedCurrency: order.settlementAssetCode,
    };
  }

  const evaluation = evaluateVerificationRules({
    order,
    incomingRecord,
    vendorWalletUrls,
    liveIncoming,
  });

  const previousStatus = order.status;

  const finalStatus = await prisma.$transaction(async (tx) => {
    // Re-read inside transaction to prevent concurrent double-consumption race
    const lockedOrder = await tx.order.findUniqueOrThrow({
      where: { id: order.id },
    });
    const lockedIncoming = await tx.incomingPayment.findUniqueOrThrow({
      where: { id: incomingRecord.id },
    });

    if (lockedOrder.status === 'PAID') {
      return 'PAID' as PaymentStatus;
    }

    await tx.incomingPayment.update({
      where: { id: lockedIncoming.id },
      data: {
        receivedAmountMinor: evaluation.observedAmountMinor,
        completed: liveIncoming.completed,
        lastCheckedAt: new Date(),
        rawResource: liveIncoming.raw as Prisma.InputJsonValue,
      },
    });

    let appliedStatus = evaluation.nextStatus;
    let appliedOutcome = evaluation.outcome;
    let appliedMessage = evaluation.message;

    if (evaluation.outcome === 'CONFIRMED') {
      if (
        lockedIncoming.consumedByOrderId &&
        lockedIncoming.consumedByOrderId !== lockedOrder.id
      ) {
        appliedOutcome = 'REJECTED_ALREADY_CONSUMED';
        appliedStatus = 'FAILED';
        appliedMessage = 'Incoming payment already claimed by concurrent order';
      } else {
        assertValidTransition(lockedOrder.status, 'PAID');

        const claimedIncoming = await tx.incomingPayment.updateMany({
          where: {
            id: lockedIncoming.id,
            OR: [
              { consumedByOrderId: null },
              { consumedByOrderId: lockedOrder.id },
            ],
          },
          data: { consumedByOrderId: lockedOrder.id },
        });

        const claimedOrder = await tx.order.updateMany({
          where: {
            id: lockedOrder.id,
            status: { not: 'PAID' },
            consumedIncomingPaymentId: null,
          },
          data: {
            status: 'PAID',
            paidAt: new Date(),
            consumedIncomingPaymentId: lockedIncoming.id,
          },
        });

        if (claimedIncoming.count !== 1 || claimedOrder.count !== 1) {
          throw new Error('Concurrent verification conflict detected; transaction aborted');
        }
      }
    } else if (appliedStatus !== lockedOrder.status) {
      assertValidTransition(lockedOrder.status, appliedStatus);
      await tx.order.update({
        where: { id: lockedOrder.id },
        data: { status: appliedStatus },
      });
    }

    await tx.verificationAttempt.create({
      data: {
        orderId: lockedOrder.id,
        vendorId: lockedOrder.vendorId,
        incomingPaymentId: lockedIncoming.id,
        triggerSource: params.triggerSource,
        outcome: appliedOutcome,
        expectedAmountMinor: lockedOrder.settlementAmountMinor,
        observedAmountMinor: evaluation.observedAmountMinor,
        expectedCurrency: lockedOrder.settlementAssetCode,
        observedCurrency: evaluation.observedCurrency,
        vendorMatched: evaluation.checks.vendorMatched,
        resourceMatched: evaluation.checks.resourceMatched,
        notPreviouslyConsumed: evaluation.checks.notPreviouslyConsumed,
        notExpired: evaluation.checks.notExpired,
        incomingCompleted: evaluation.checks.incomingCompleted,
        details: {
          checks: evaluation.checks,
          message: appliedMessage,
          liveIncomingId: liveIncoming.id,
        },
      },
    });

    await tx.verificationLog.create({
      data: {
        orderId: lockedOrder.id,
        vendorId: lockedOrder.vendorId,
        step: 'INDEPENDENT_VERIFICATION',
        status: appliedOutcome === 'CONFIRMED' ? 'PASS' : 'FAIL',
        message: appliedMessage,
        evidence: {
          outcome: appliedOutcome,
          checks: evaluation.checks,
          observedAmountMinor: evaluation.observedAmountMinor.toString(),
          expectedAmountMinor: lockedOrder.settlementAmountMinor.toString(),
          observedCurrency: evaluation.observedCurrency,
          expectedCurrency: lockedOrder.settlementAssetCode,
          triggerSource: params.triggerSource,
        },
      },
    });

    await recordAuditLog(
      {
        actorUserId: params.actorUserId ?? null,
        actorRole: params.actorRole ?? 'VERIFICATION_ENGINE',
        action:
          appliedOutcome === 'CONFIRMED'
            ? 'ORDER_VERIFIED_PAID'
            : `ORDER_VERIFICATION_${appliedOutcome}`,
        entityType: 'Order',
        entityId: lockedOrder.id,
        previousState: lockedOrder.status,
        newState: appliedStatus,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        metadata: {
          outcome: appliedOutcome,
          triggerSource: params.triggerSource,
          incomingPaymentId: lockedIncoming.openPaymentsResourceId,
        },
      },
      tx
    );

    return appliedStatus;
  });

  return {
    verified: finalStatus === 'PAID',
    orderId: order.id,
    orderReference: order.orderReference,
    previousStatus,
    newStatus: finalStatus,
    outcome: finalStatus === 'PAID' ? 'CONFIRMED' : evaluation.outcome,
    message: evaluation.message,
    checks: evaluation.checks,
    observedAmountMinor: evaluation.observedAmountMinor.toString(),
    expectedAmountMinor: order.settlementAmountMinor.toString(),
    observedCurrency: evaluation.observedCurrency,
    expectedCurrency: order.settlementAssetCode,
  };
}
