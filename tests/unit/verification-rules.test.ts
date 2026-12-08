import { describe, expect, it } from 'vitest';
import {
  convertEtbToTestUsdMinor,
  formatMinorToDecimal,
  normalizeToScale,
  parseDecimalToMinor,
} from '@/lib/money';
import {
  assertValidTransition,
  canTransitionStatus,
} from '@/lib/status-machine';
import { normalizePaymentPointerToUrl } from '@/services/open-payments/payment-pointer';
import { evaluateVerificationRules } from '@/services/verification-engine';
import {
  buildRafikiWebhookSignature,
  verifyRafikiWebhookSignature,
} from '@/services/webhook-service';

describe('Monetary Arithmetic (BigInt Minor Units)', () => {
  it('parses and formats decimal amounts without floating point errors', () => {
    const minor = parseDecimalToMinor('95.50', 2);
    expect(minor).toBe(9550n);
    expect(formatMinorToDecimal(minor, 2)).toBe('95.50');
    expect(parseDecimalToMinor('0.1', 2) + parseDecimalToMinor('0.2', 2)).toBe(30n);
  });

  it('normalizes compatible asset scales and converts ETB to test USD', () => {
    expect(normalizeToScale(100n, 2, 4)).toBe(10000n);
    expect(normalizeToScale(10000n, 4, 2)).toBe(100n);
    expect(convertEtbToTestUsdMinor(9500n, 8)).toBe(76n);
  });
});

describe('Payment Pointer Discovery Normalization', () => {
  it('resolves $ pointers and HTTPS wallet URLs per spec', () => {
    expect(
      normalizePaymentPointerToUrl('$happy-life-bank-backend/accounts/cafeteria')
    ).toEqual({
      paymentPointer: '$happy-life-bank-backend/accounts/cafeteria',
      walletAddressUrl: 'https://happy-life-bank-backend/accounts/cafeteria',
    });

    expect(normalizePaymentPointerToUrl('$example.com')).toEqual({
      paymentPointer: '$example.com',
      walletAddressUrl: 'https://example.com/.well-known/pay',
    });
  });
});

describe('Order Status State Machine', () => {
  it('permits valid transitions and blocks illegal transitions', () => {
    expect(canTransitionStatus('AWAITING_PAYMENT', 'PAID')).toBe(true);
    expect(canTransitionStatus('EXPIRED', 'PAID')).toBe(false);
    expect(() => assertValidTransition('REFUNDED', 'PAID')).toThrow();
  });
});

describe('Verification Engine Rule Evaluator', () => {
  const baseOrder = {
    id: 'ord_1',
    orderReference: 'JPV-20261208-AAA111',
    vendorId: 'ven_1',
    settlementAmountMinor: 76n,
    settlementAssetCode: 'USD',
    settlementAssetScale: 2,
    expiresAt: new Date(Date.now() + 60_000),
    status: 'PROCESSING' as const,
    consumedIncomingPaymentId: null,
  };

  const baseIncomingRecord = {
    id: 'inc_1',
    orderId: 'ord_1',
    vendorId: 'ven_1',
    openPaymentsResourceId: 'https://bank.test/incoming-payments/1',
    externalRef: 'JPV-20261208-AAA111',
    consumedByOrderId: null,
  };

  const baseLiveIncoming = {
    id: 'https://bank.test/incoming-payments/1',
    walletAddress: 'https://bank.test/accounts/vendor',
    completed: true,
    receivedAmount: { value: '76', assetCode: 'USD', assetScale: 2 },
    metadata: { externalRef: 'JPV-20261208-AAA111' },
    raw: {},
  };

  it('confirms PAID when all 9 checks pass', () => {
    const res = evaluateVerificationRules({
      order: baseOrder,
      incomingRecord: baseIncomingRecord,
      vendorWalletUrls: ['https://bank.test/accounts/vendor'],
      liveIncoming: baseLiveIncoming,
    });
    expect(res.outcome).toBe('CONFIRMED');
    expect(res.nextStatus).toBe('PAID');
  });

  it('rejects wrong vendor wallet', () => {
    const res = evaluateVerificationRules({
      order: baseOrder,
      incomingRecord: baseIncomingRecord,
      vendorWalletUrls: ['https://bank.test/accounts/other-vendor'],
      liveIncoming: baseLiveIncoming,
    });
    expect(res.outcome).toBe('REJECTED_VENDOR_MISMATCH');
    expect(res.nextStatus).toBe('FAILED');
  });

  it('marks PARTIAL when received amount is positive but below expected', () => {
    const res = evaluateVerificationRules({
      order: baseOrder,
      incomingRecord: baseIncomingRecord,
      vendorWalletUrls: ['https://bank.test/accounts/vendor'],
      liveIncoming: {
        ...baseLiveIncoming,
        completed: false,
        receivedAmount: { value: '38', assetCode: 'USD', assetScale: 2 },
      },
    });
    expect(res.outcome).toBe('REJECTED_AMOUNT_MISMATCH');
    expect(res.nextStatus).toBe('PARTIAL');
  });

  it('rejects currency mismatch', () => {
    const res = evaluateVerificationRules({
      order: baseOrder,
      incomingRecord: baseIncomingRecord,
      vendorWalletUrls: ['https://bank.test/accounts/vendor'],
      liveIncoming: {
        ...baseLiveIncoming,
        receivedAmount: { value: '76', assetCode: 'EUR', assetScale: 2 },
      },
    });
    expect(res.outcome).toBe('REJECTED_CURRENCY_MISMATCH');
    expect(res.nextStatus).toBe('FAILED');
  });

  it('rejects expired orders', () => {
    const res = evaluateVerificationRules({
      order: { ...baseOrder, expiresAt: new Date(Date.now() - 1000) },
      incomingRecord: baseIncomingRecord,
      vendorWalletUrls: ['https://bank.test/accounts/vendor'],
      liveIncoming: baseLiveIncoming,
    });
    expect(res.outcome).toBe('REJECTED_EXPIRED');
    expect(res.nextStatus).toBe('EXPIRED');
  });

  it('prevents double consumption of incoming payment', () => {
    const res = evaluateVerificationRules({
      order: baseOrder,
      incomingRecord: { ...baseIncomingRecord, consumedByOrderId: 'ord_other' },
      vendorWalletUrls: ['https://bank.test/accounts/vendor'],
      liveIncoming: baseLiveIncoming,
    });
    expect(res.outcome).toBe('REJECTED_ALREADY_CONSUMED');
    expect(res.nextStatus).toBe('FAILED');
  });
});

describe('Rafiki Webhook Signature Verification', () => {
  it('validates authentic HMAC-SHA256 signature and rejects tampering', () => {
    const body = JSON.stringify({ id: 'evt_1', type: 'incoming_payment.completed' });
    const secret = 'test-secret-123';
    const sig = buildRafikiWebhookSignature(body, secret);

    expect(
      verifyRafikiWebhookSignature({
        rawBody: body,
        signatureHeader: sig,
        secret,
      }).valid
    ).toBe(true);

    expect(
      verifyRafikiWebhookSignature({
        rawBody: body + ' ',
        signatureHeader: sig,
        secret,
      }).valid
    ).toBe(false);
  });
});
