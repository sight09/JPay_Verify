import { PaymentStatus } from '@prisma/client';

/**
 * Permitted state machine transitions for JimmaPay Verify orders.
 * Enforces the core invariant: an order CANNOT transition to PAID unless
 * executed via the independent Payment Verification Engine.
 */
export const ALLOWED_TRANSITIONS: Record<PaymentStatus, PaymentStatus[]> = {
  CREATED: ['AWAITING_PAYMENT', 'EXPIRED', 'FAILED'],
  AWAITING_PAYMENT: [
    'PAYMENT_PENDING',
    'AUTHORIZATION_REQUIRED',
    'PROCESSING',
    'PARTIAL',
    'PAID',
    'DECLINED',
    'FAILED',
    'EXPIRED',
    'NOT_CONFIRMED',
  ],
  PAYMENT_PENDING: [
    'AUTHORIZATION_REQUIRED',
    'AUTHORIZED',
    'PROCESSING',
    'PARTIAL',
    'PAID',
    'DECLINED',
    'FAILED',
    'EXPIRED',
    'NOT_CONFIRMED',
  ],
  AUTHORIZATION_REQUIRED: [
    'AUTHORIZED',
    'DECLINED',
    'EXPIRED',
    'FAILED',
    'NOT_CONFIRMED',
  ],
  AUTHORIZED: [
    'PROCESSING',
    'PARTIAL',
    'PAID',
    'FAILED',
    'EXPIRED',
    'NOT_CONFIRMED',
  ],
  PROCESSING: [
    'PAID',
    'PARTIAL',
    'FAILED',
    'EXPIRED',
    'NOT_CONFIRMED',
    'PAYMENT_PENDING',
  ],
  PARTIAL: [
    'PROCESSING',
    'PAID',
    'FAILED',
    'EXPIRED',
    'NOT_CONFIRMED',
    'REFUND_PENDING',
  ],
  NOT_CONFIRMED: [
    'PROCESSING',
    'PAYMENT_PENDING',
    'PAID',
    'PARTIAL',
    'FAILED',
    'EXPIRED',
  ],
  PAID: ['REFUND_PENDING'],
  DECLINED: ['AWAITING_PAYMENT', 'EXPIRED', 'FAILED'],
  FAILED: ['AWAITING_PAYMENT', 'EXPIRED'],
  EXPIRED: [],
  REFUND_PENDING: ['REFUNDED', 'FAILED'],
  REFUNDED: [],
};

export function canTransitionStatus(
  from: PaymentStatus,
  to: PaymentStatus
): boolean {
  if (from === to) return true;
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertValidTransition(
  from: PaymentStatus,
  to: PaymentStatus
): void {
  if (!canTransitionStatus(from, to)) {
    throw new Error(
      `Illegal payment status transition from ${from} to ${to}`
    );
  }
}

export const TERMINAL_STATUSES: PaymentStatus[] = [
  'PAID',
  'EXPIRED',
  'REFUNDED',
];

export const STATUS_META: Record<
  PaymentStatus,
  { label: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }
> = {
  CREATED: { label: 'Created', tone: 'neutral' },
  AWAITING_PAYMENT: { label: 'Awaiting Payment', tone: 'info' },
  PAYMENT_PENDING: { label: 'Payment Pending', tone: 'warning' },
  AUTHORIZATION_REQUIRED: { label: 'Authorization Required', tone: 'warning' },
  AUTHORIZED: { label: 'Authorized', tone: 'info' },
  PROCESSING: { label: 'Processing', tone: 'info' },
  PAID: { label: 'Verified & Paid', tone: 'success' },
  PARTIAL: { label: 'Partial Payment', tone: 'warning' },
  DECLINED: { label: 'Declined', tone: 'danger' },
  FAILED: { label: 'Failed', tone: 'danger' },
  EXPIRED: { label: 'Expired', tone: 'neutral' },
  NOT_CONFIRMED: { label: 'Not Confirmed', tone: 'warning' },
  REFUND_PENDING: { label: 'Refund Pending', tone: 'warning' },
  REFUNDED: { label: 'Refunded', tone: 'neutral' },
};
