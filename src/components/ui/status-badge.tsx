import { cn } from '@/lib/utils';

const TONE_CLASSES: Record<
  string,
  { wrap: string; dot: string }
> = {
  neutral: {
    wrap: 'bg-slate-100/90 text-slate-700 border-slate-200',
    dot: 'bg-slate-500',
  },
  info: {
    wrap: 'bg-sky-50 text-sky-800 border-sky-200',
    dot: 'bg-sky-500',
  },
  warning: {
    wrap: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
  },
  success: {
    wrap: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-600',
  },
  danger: {
    wrap: 'bg-rose-50 text-rose-800 border-rose-200',
    dot: 'bg-rose-600',
  },
};

const STATUS_TONE_MAP: Record<string, { label: string; tone: string }> = {
  CREATED: { label: 'Created', tone: 'neutral' },
  AWAITING_PAYMENT: { label: 'Awaiting Payment', tone: 'info' },
  PAYMENT_PENDING: { label: 'Payment Pending', tone: 'warning' },
  AUTHORIZATION_REQUIRED: { label: 'Auth Required', tone: 'warning' },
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
  APPROVED: { label: 'Approved', tone: 'success' },
  PENDING: { label: 'Pending Review', tone: 'warning' },
  SUSPENDED: { label: 'Suspended', tone: 'danger' },
  SIMULATION: { label: 'Simulation Mode', tone: 'warning' },
  REAL_TEST_INTEGRATION: { label: 'Rafiki Testnet', tone: 'info' },
  STUDENT: { label: 'Student', tone: 'info' },
  VENDOR: { label: 'Vendor', tone: 'success' },
  ADMIN: { label: 'Admin', tone: 'neutral' },
};

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const entry = STATUS_TONE_MAP[status] ?? {
    label: status,
    tone: 'neutral',
  };
  const palette = TONE_CLASSES[entry.tone] ?? TONE_CLASSES.neutral;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight whitespace-nowrap',
        palette.wrap,
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', palette.dot)} />
      {entry.label}
    </span>
  );
}
