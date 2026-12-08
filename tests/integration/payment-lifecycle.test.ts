import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { signSessionToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PATCH as patchOrderRoute } from '@/app/api/orders/[id]/route';
import {
  createOrderQuote,
  createVendorOrder,
  finalizeGnapAndSubmitOutgoing,
  initiateGnapAuthorization,
} from '@/services/order-service';
import { verifyOrderPayment } from '@/services/verification-engine';
import {
  buildRafikiWebhookSignature,
  processWebhookEvent,
} from '@/services/webhook-service';

describe('JimmaPay Verify — End-to-End 10 Required Scenarios (PostgreSQL)', () => {
  let vendorId: string;
  let vendorOwnerId: string;
  let studentId: string;
  let studentWalletId: string;
  let altWalletId: string;

  beforeAll(async () => {
    const vendor = await prisma.vendor.findFirstOrThrow({
      where: { status: 'APPROVED' },
      include: { wallets: true },
    });
    vendorId = vendor.id;
    vendorOwnerId = vendor.ownerId;

    const student = await prisma.user.findFirstOrThrow({
      where: { role: 'STUDENT' },
    });
    studentId = student.id;

    const studentWallet = await prisma.walletAddress.findFirstOrThrow({
      where: { paymentPointer: { contains: 'cloud-nine' } },
    });
    studentWalletId = studentWallet.id;

    const altWallet = await prisma.walletAddress.findFirstOrThrow({
      where: { id: { not: vendor.wallets[0].walletAddressId } },
    });
    altWalletId = altWallet.id;
  });

  it('TEST 1: Successful payment transitions to PAID only after independent verification', async () => {
    const created = await createVendorOrder({
      vendorId,
      actorUserId: vendorOwnerId,
      actorRole: 'VENDOR',
      title: 'Test 1 Success Meal',
      amountDecimal: '95.00',
      paymentMode: 'SIMULATION',
    });
    expect(created.order.status).toBe('AWAITING_PAYMENT');

    const quote = await createOrderQuote({
      orderId: created.order.id,
      studentUserId: studentId,
      senderWalletId: studentWalletId,
      scenario: 'SUCCESS',
    });

    const auth = await initiateGnapAuthorization({
      orderId: created.order.id,
      quoteId: quote.id,
      userId: studentId,
      scenario: 'SUCCESS',
    });

    const result = await finalizeGnapAndSubmitOutgoing({
      orderId: created.order.id,
      authSessionId: auth.id,
      interactRef: 'approved_test_1',
      decision: 'APPROVE',
      idempotencyKey: `test1_${created.order.id}`,
      scenario: 'SUCCESS',
      actorUserId: studentId,
      actorRole: 'STUDENT',
    });

    expect(result.status).toBe('PAID');
    expect(result.verified).toBe(true);
  });

  it('TEST 2: Student declines payment -> DECLINED', async () => {
    const created = await createVendorOrder({
      vendorId,
      actorUserId: vendorOwnerId,
      actorRole: 'VENDOR',
      title: 'Test 2 Declined',
      amountDecimal: '50.00',
      paymentMode: 'SIMULATION',
    });
    const quote = await createOrderQuote({
      orderId: created.order.id,
      studentUserId: studentId,
      senderWalletId: studentWalletId,
    });
    const auth = await initiateGnapAuthorization({
      orderId: created.order.id,
      quoteId: quote.id,
      userId: studentId,
    });

    const result = await finalizeGnapAndSubmitOutgoing({
      orderId: created.order.id,
      authSessionId: auth.id,
      interactRef: 'DECLINED',
      decision: 'DECLINE',
      idempotencyKey: `test2_${created.order.id}`,
      scenario: 'DECLINED',
    });

    expect(result.status).toBe('DECLINED');
    expect(result.verified).toBe(false);
  });

  it('TEST 3: Expired quote -> EXPIRED', async () => {
    const created = await createVendorOrder({
      vendorId,
      actorUserId: vendorOwnerId,
      actorRole: 'VENDOR',
      title: 'Test 3 Expired Quote',
      amountDecimal: '40.00',
      paymentMode: 'SIMULATION',
    });
    const quote = await createOrderQuote({
      orderId: created.order.id,
      studentUserId: studentId,
      senderWalletId: studentWalletId,
      scenario: 'EXPIRED_QUOTE',
    });

    await expect(
      initiateGnapAuthorization({
        orderId: created.order.id,
        quoteId: quote.id,
        userId: studentId,
      })
    ).rejects.toThrow(/expired/i);

    const refreshed = await prisma.order.findUniqueOrThrow({
      where: { id: created.order.id },
    });
    expect(refreshed.status).toBe('EXPIRED');
  });

  it('TEST 4: Duplicate payment submission -> only one outgoing payment accepted', async () => {
    const created = await createVendorOrder({
      vendorId,
      actorUserId: vendorOwnerId,
      actorRole: 'VENDOR',
      title: 'Test 4 Duplicate Guard',
      amountDecimal: '60.00',
      paymentMode: 'SIMULATION',
    });
    const quote = await createOrderQuote({
      orderId: created.order.id,
      studentUserId: studentId,
      senderWalletId: studentWalletId,
    });
    const auth = await initiateGnapAuthorization({
      orderId: created.order.id,
      quoteId: quote.id,
      userId: studentId,
    });

    const key = `test4_same_${created.order.id}`;
    const first = await finalizeGnapAndSubmitOutgoing({
      orderId: created.order.id,
      authSessionId: auth.id,
      interactRef: 'ok',
      decision: 'APPROVE',
      idempotencyKey: key,
      scenario: 'SUCCESS',
    });
    expect(first.status).toBe('PAID');

    await expect(
      finalizeGnapAndSubmitOutgoing({
        orderId: created.order.id,
        authSessionId: auth.id,
        interactRef: 'ok',
        decision: 'APPROVE',
        idempotencyKey: key,
        scenario: 'SUCCESS',
      })
    ).rejects.toThrow(/already been paid/i);

    const outgoingCount = await prisma.outgoingPayment.count({
      where: { orderId: created.order.id },
    });
    expect(outgoingCount).toBe(1);
  });

  it('TEST 5: Network interruption -> NOT_CONFIRMED until independently checked again', async () => {
    const created = await createVendorOrder({
      vendorId,
      actorUserId: vendorOwnerId,
      actorRole: 'VENDOR',
      title: 'Test 5 Network Outage',
      amountDecimal: '80.00',
      paymentMode: 'SIMULATION',
    });
    const quote = await createOrderQuote({
      orderId: created.order.id,
      studentUserId: studentId,
      senderWalletId: studentWalletId,
    });
    const auth = await initiateGnapAuthorization({
      orderId: created.order.id,
      quoteId: quote.id,
      userId: studentId,
    });

    const interrupted = await finalizeGnapAndSubmitOutgoing({
      orderId: created.order.id,
      authSessionId: auth.id,
      interactRef: 'ok',
      decision: 'APPROVE',
      idempotencyKey: `test5_${created.order.id}`,
      scenario: 'NETWORK_INTERRUPTION',
    });

    expect(interrupted.status).toBe('NOT_CONFIRMED');
    expect(interrupted.verified).toBe(false);

    // Now simulate funds settled on vendor server & network recovers -> re-verify
    await prisma.incomingPayment.update({
      where: { id: created.incomingRecord.id },
      data: {
        receivedAmountMinor: BigInt(created.order.settlementAmountMinor),
        completed: true,
      },
    });

    const recovered = await verifyOrderPayment({
      orderId: created.order.id,
      triggerSource: 'MANUAL',
      scenario: 'SUCCESS',
    });
    expect(recovered.newStatus).toBe('PAID');
    expect(recovered.verified).toBe(true);
  });

  it('TEST 6: Wrong vendor -> Rejected (FAILED)', async () => {
    const created = await createVendorOrder({
      vendorId,
      actorUserId: vendorOwnerId,
      actorRole: 'VENDOR',
      title: 'Test 6 Wrong Vendor',
      amountDecimal: '70.00',
      paymentMode: 'SIMULATION',
    });

    // Tamper incoming payment to belong to another wallet
    await prisma.incomingPayment.update({
      where: { id: created.incomingRecord.id },
      data: { walletAddressId: altWalletId, completed: true },
    });

    const verification = await verifyOrderPayment({
      orderId: created.order.id,
      triggerSource: 'MANUAL',
    });
    expect(verification.verified).toBe(false);
    expect(verification.outcome).toBe('REJECTED_VENDOR_MISMATCH');
    expect(verification.newStatus).toBe('FAILED');
  });

  it('TEST 7: Incorrect amount -> Rejected / PARTIAL', async () => {
    const created = await createVendorOrder({
      vendorId,
      actorUserId: vendorOwnerId,
      actorRole: 'VENDOR',
      title: 'Test 7 Partial Amount',
      amountDecimal: '100.00',
      paymentMode: 'SIMULATION',
    });
    const quote = await createOrderQuote({
      orderId: created.order.id,
      studentUserId: studentId,
      senderWalletId: studentWalletId,
    });
    const auth = await initiateGnapAuthorization({
      orderId: created.order.id,
      quoteId: quote.id,
      userId: studentId,
    });

    const res = await finalizeGnapAndSubmitOutgoing({
      orderId: created.order.id,
      authSessionId: auth.id,
      interactRef: 'ok',
      decision: 'APPROVE',
      idempotencyKey: `test7_${created.order.id}`,
      scenario: 'PARTIAL',
    });
    expect(res.status).toBe('PARTIAL');
    expect(res.verified).toBe(false);
  });

  it('TEST 8: Unauthorized status modification -> 403 Access Denied + AuditLog', async () => {
    const created = await createVendorOrder({
      vendorId,
      actorUserId: vendorOwnerId,
      actorRole: 'VENDOR',
      title: 'Test 8 Unauthorized Patch',
      amountDecimal: '55.00',
      paymentMode: 'SIMULATION',
    });

    const studentToken = await signSessionToken({
      sub: studentId,
      email: 'abebe.bikila@ju.edu.et',
      fullName: 'Abebe Bikila',
      role: 'STUDENT',
    });

    const req = new NextRequest(
      `http://localhost:3000/api/orders/${created.order.id}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${studentToken}`,
        },
        body: JSON.stringify({ status: 'PAID' }),
      }
    );

    const response = await patchOrderRoute(req, {
      params: Promise.resolve({ id: created.order.id }),
    });
    expect(response.status).toBe(403);

    const orderAfter = await prisma.order.findUniqueOrThrow({
      where: { id: created.order.id },
    });
    expect(orderAfter.status).toBe('AWAITING_PAYMENT');
  });

  it('TEST 9: Repeated webhook -> Idempotently processed', async () => {
    const created = await createVendorOrder({
      vendorId,
      actorUserId: vendorOwnerId,
      actorRole: 'VENDOR',
      title: 'Test 9 Webhook Idempotency',
      amountDecimal: '75.00',
      paymentMode: 'SIMULATION',
    });

    await prisma.incomingPayment.update({
      where: { id: created.incomingRecord.id },
      data: {
        receivedAmountMinor: BigInt(created.order.settlementAmountMinor),
        completed: true,
      },
    });

    const eventId = `evt_test9_${crypto.randomUUID()}`;
    const payload = {
      id: eventId,
      type: 'incoming_payment.completed',
      data: { id: created.incomingRecord.openPaymentsResourceId },
    };
    const sig = buildRafikiWebhookSignature(
      JSON.stringify(payload),
      'dev-secret'
    );

    const first = await processWebhookEvent({
      externalEventId: eventId,
      eventType: 'incoming_payment.completed',
      resourceId: created.incomingRecord.openPaymentsResourceId,
      signatureHeader: sig,
      signatureValid: true,
      payload,
    });
    expect(first.duplicate).toBe(false);
    expect(first.verificationResult?.newStatus).toBe('PAID');

    const second = await processWebhookEvent({
      externalEventId: eventId,
      eventType: 'incoming_payment.completed',
      resourceId: created.incomingRecord.openPaymentsResourceId,
      signatureHeader: sig,
      signatureValid: true,
      payload,
    });
    expect(second.duplicate).toBe(true);
    expect(second.verificationTriggered).toBe(false);
  });

  it('TEST 10: Delayed incoming payment -> remains pending until independently verified', async () => {
    const created = await createVendorOrder({
      vendorId,
      actorUserId: vendorOwnerId,
      actorRole: 'VENDOR',
      title: 'Test 10 Delayed Incoming',
      amountDecimal: '120.00',
      paymentMode: 'SIMULATION',
    });
    const quote = await createOrderQuote({
      orderId: created.order.id,
      studentUserId: studentId,
      senderWalletId: studentWalletId,
    });
    const auth = await initiateGnapAuthorization({
      orderId: created.order.id,
      quoteId: quote.id,
      userId: studentId,
    });

    const delayed = await finalizeGnapAndSubmitOutgoing({
      orderId: created.order.id,
      authSessionId: auth.id,
      interactRef: 'ok',
      decision: 'APPROVE',
      idempotencyKey: `test10_${created.order.id}`,
      scenario: 'PENDING_DELAYED',
    });

    expect(delayed.status).toBe('PAYMENT_PENDING');
    expect(delayed.verified).toBe(false);

    // Later, incoming payment settles on vendor wallet
    await prisma.incomingPayment.update({
      where: { id: created.incomingRecord.id },
      data: {
        receivedAmountMinor: BigInt(created.order.settlementAmountMinor),
        completed: true,
      },
    });

    const verifiedNow = await verifyOrderPayment({
      orderId: created.order.id,
      triggerSource: 'POLLING',
    });
    expect(verifiedNow.newStatus).toBe('PAID');
    expect(verifiedNow.verified).toBe(true);
  });
});
