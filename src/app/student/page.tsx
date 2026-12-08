'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  QrCode,
  Camera,
  CameraOff,
  Receipt,
  ArrowRight,
  Wallet,
  CheckCircle2,
  Search,
  Printer,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { CopyButton } from '@/components/ui/copy-button';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { Modal } from '@/components/ui/modal';
import { StatCard } from '@/components/ui/stat-card';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatMinorString } from '@/lib/utils';

interface StudentOrder {
  id: string;
  orderReference: string;
  title: string;
  displayAmountMinor: string;
  displayCurrency: string;
  displayScale: number;
  settlementAmountMinor: string;
  settlementAssetCode: string;
  settlementAssetScale: number;
  status: string;
  paidAt: string | null;
  createdAt: string;
  vendor: { businessName: string; campusLocation: string };
  paymentRequests: Array<{ token: string }>;
  incomingPayments: Array<{ openPaymentsResourceId: string }>;
}

interface StudentDashboardData {
  student: {
    id: string;
    fullName: string;
    email: string;
    profile?: {
      studentIdNumber: string;
      department: string;
      campus: string;
      defaultWallet?: {
        paymentPointer: string;
        providerName: string;
        assetCode: string;
      };
    };
  };
  orders: StudentOrder[];
  openRequests: Array<{
    id: string;
    orderReference: string;
    title: string;
    displayAmountMinor: string;
    displayCurrency: string;
    displayScale: number;
    vendor: { businessName: string; campusLocation: string };
    paymentRequests: Array<{ token: string }>;
  }>;
}

export default function StudentPortalPage() {
  const router = useRouter();
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [scannerActive, setScannerActive] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [statusTab, setStatusTab] = useState<'ALL' | 'PAID' | 'PENDING' | 'FAILED'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [receiptOrder, setReceiptOrder] = useState<StudentOrder | null>(null);
  const scannerRef = useRef<{ stop: () => Promise<void> } | null>(null);

  useEffect(() => {
    fetch('/api/student/dashboard')
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) {
          setError(json.error || 'Please sign in as a Student.');
          return;
        }
        setData(json);
      })
      .catch(() => setError('Failed to load student dashboard'))
      .finally(() => setLoading(false));

    return () => {
      scannerRef.current?.stop().catch(() => {});
    };
  }, []);

  const stats = useMemo(() => {
    if (!data) return { paidCount: 0, paidEtbMinor: '0', pendingCount: 0 };
    let paidCount = 0;
    let paidEtb = 0n;
    let pendingCount = 0;
    for (const o of data.orders) {
      if (o.status === 'PAID') {
        paidCount += 1;
        paidEtb += BigInt(o.displayAmountMinor || 0);
      } else if (
        ['AWAITING_PAYMENT', 'AUTHORIZATION_REQUIRED', 'PAYMENT_PENDING', 'PROCESSING'].includes(
          o.status
        )
      ) {
        pendingCount += 1;
      }
    }
    return { paidCount, paidEtbMinor: paidEtb.toString(), pendingCount };
  }, [data]);

  const filteredOrders = useMemo(() => {
    if (!data) return [];
    return data.orders.filter((o) => {
      if (statusTab === 'PAID' && o.status !== 'PAID') return false;
      if (
        statusTab === 'PENDING' &&
        !['AWAITING_PAYMENT', 'AUTHORIZATION_REQUIRED', 'AUTHORIZED', 'PAYMENT_PENDING', 'PROCESSING', 'NOT_CONFIRMED'].includes(
          o.status
        )
      ) {
        return false;
      }
      if (
        statusTab === 'FAILED' &&
        !['DECLINED', 'FAILED', 'EXPIRED', 'PARTIAL'].includes(o.status)
      ) {
        return false;
      }
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          o.orderReference.toLowerCase().includes(q) ||
          o.title.toLowerCase().includes(q) ||
          o.vendor.businessName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data, statusTab, searchTerm]);

  function navigateToPaymentTarget(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed) return;
    try {
      if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
        const url = new URL(trimmed);
        const match = url.pathname.match(/\/pay\/([^/]+)/);
        if (match?.[1]) {
          router.push(`/pay/${match[1]}`);
          return;
        }
      }
    } catch {
      // treat as token
    }
    const cleaned = trimmed.replace(/^.*\/pay\//, '');
    router.push(`/pay/${cleaned}`);
  }

  async function toggleCameraScanner() {
    if (scannerActive) {
      await scannerRef.current?.stop().catch(() => {});
      scannerRef.current = null;
      setScannerActive(false);
      return;
    }

    setScanError(null);
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      setScannerActive(true);
      setTimeout(async () => {
        try {
          const qr = new Html5Qrcode('student-qr-reader');
          scannerRef.current = qr;
          await qr.start(
            { facingMode: 'environment' },
            { fps: 10, qrbox: { width: 220, height: 220 } },
            (decodedText) => {
              qr.stop().catch(() => {});
              setScannerActive(false);
              navigateToPaymentTarget(decodedText);
            },
            () => {}
          );
        } catch (err) {
          setScannerActive(false);
          setScanError(
            err instanceof Error
              ? `Camera unavailable: ${err.message}. Paste the payment link below instead.`
              : 'Camera permission unavailable. Paste the payment link below instead.'
          );
        }
      }, 100);
    } catch {
      setScanError('QR Scanner failed to initialize.');
    }
  }

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error || !data) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardHeader>
          <CardTitle>Student Portal Access Required</CardTitle>
          <CardDescription>{error}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Link
            href="/login"
            className="rounded-lg bg-[#0b6e5c] px-4 py-2 text-sm font-medium text-white hover:bg-[#09594b]"
          >
            Sign in as Student
          </Link>
          <Link
            href="/demo"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Open Demo Lab
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header & Student Wallet Strip */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs lg:flex-row lg:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
              Welcome, {data.student.fullName}
            </h1>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-[11px] font-medium text-slate-700">
              {data.student.profile?.studentIdNumber || 'JU STUDENT'}
            </span>
          </div>
          <p className="text-xs text-slate-500 sm:text-sm">
            {data.student.profile?.department} • {data.student.profile?.campus}
          </p>
        </div>

        {data.student.profile?.defaultWallet && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0b1220] text-emerald-300">
                <Wallet className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="font-mono font-semibold text-slate-900 truncate max-w-[240px]">
                  {data.student.profile.defaultWallet.paymentPointer}
                </p>
                <p className="text-[11px] text-slate-500">
                  {data.student.profile.defaultWallet.providerName}
                </p>
              </div>
            </div>
            <CopyButton
              value={data.student.profile.defaultWallet.paymentPointer}
              label="Copy"
            />
          </div>
        )}
      </div>

      {/* Real KPI Row */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Verified Campus Spend"
          value={formatMinorString(stats.paidEtbMinor, 'ETB', 2)}
          subtext={`Across ${stats.paidCount} verified receipt${stats.paidCount === 1 ? '' : 's'}`}
          tone="success"
          icon={<CheckCircle2 className="h-4 w-4 text-emerald-700" />}
        />
        <StatCard
          label="In-Progress Payments"
          value={stats.pendingCount}
          subtext="Awaiting authorization or confirmation"
          tone="warning"
          icon={<Clock className="h-4 w-4 text-amber-700" />}
        />
        <StatCard
          label="Open Campus Orders"
          value={data.openRequests.length}
          subtext="Active QR requests ready to pay"
          tone="info"
          icon={<QrCode className="h-4 w-4 text-sky-700" />}
        />
      </div>

      {/* Scanner & Open Requests */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <QrCode className="h-4 w-4 text-[#0b6e5c]" />
              Scan Vendor QR Code
            </CardTitle>
            <CardDescription>
              Point your camera at a campus merchant QR or paste a checkout link
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant={scannerActive ? 'danger' : 'primary'}
                onClick={toggleCameraScanner}
              >
                {scannerActive ? (
                  <>
                    <CameraOff className="h-4 w-4" /> Stop Camera
                  </>
                ) : (
                  <>
                    <Camera className="h-4 w-4" /> Open Device Camera
                  </>
                )}
              </Button>
              <span className="text-[11px] text-slate-500">
                Supports mobile &amp; laptop webcams
              </span>
            </div>

            {scannerActive && (
              <div className="relative overflow-hidden rounded-xl border-2 border-[#0b6e5c] bg-slate-950 p-1">
                <div id="student-qr-reader" className="overflow-hidden rounded-lg" />
              </div>
            )}

            {scanError && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                {scanError}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                navigateToPaymentTarget(manualInput);
              }}
              className="space-y-2 border-t border-slate-100 pt-4"
            >
              <label className="block text-xs font-medium text-slate-700">
                Manual Payment Link or Token
              </label>
              <div className="flex gap-2">
                <input
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="Paste http://localhost:3015/pay/... or token"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0b6e5c] focus:outline-none"
                />
                <Button type="submit" variant="secondary">
                  Open
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Active Campus Payment Requests</CardTitle>
            <CardDescription>
              Live unpaid orders available at Jimma University vendors
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {data.openRequests.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={<QrCode className="h-5 w-5" />}
                  title="No open campus orders right now"
                  description="Create a new order in the Vendor Console to test two-device QR scanning."
                />
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[340px] overflow-y-auto">
                {data.openRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {req.title}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {req.vendor.businessName} •{' '}
                        <span className="font-mono text-[11px]">
                          {req.orderReference}
                        </span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="text-sm font-bold tabular-nums text-slate-950">
                        {formatMinorString(
                          req.displayAmountMinor,
                          req.displayCurrency,
                          req.displayScale
                        )}
                      </span>
                      {req.paymentRequests[0] && (
                        <Link
                          href={`/pay/${req.paymentRequests[0].token}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0b6e5c] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#09594b]"
                        >
                          Pay
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Transaction History & Digital Receipts */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Receipt className="h-4 w-4 text-[#0b6e5c]" />
                <CardTitle>Transaction History &amp; Digital Receipts</CardTitle>
              </div>
              <CardDescription>
                Every receipt reflects server-verified Open Payments status
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                <input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search vendor or ref..."
                  className="rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs focus:border-[#0b6e5c] focus:outline-none"
                />
              </div>
              <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                {(['ALL', 'PAID', 'PENDING', 'FAILED'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStatusTab(tab)}
                    className={`rounded-md px-2.5 py-1 font-medium cursor-pointer transition-colors ${
                      statusTab === tab
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab === 'ALL'
                      ? 'All'
                      : tab === 'PAID'
                      ? 'Paid'
                      : tab === 'PENDING'
                      ? 'Pending'
                      : 'Unpaid'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {filteredOrders.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Receipt className="h-5 w-5" />}
                title="No matching transactions"
                description="Scan a vendor QR code or adjust your filters to view past campus payments."
              />
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Reference</th>
                  <th className="px-4 py-3 font-semibold">Vendor</th>
                  <th className="px-4 py-3 font-semibold">Item</th>
                  <th className="px-4 py-3 font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono font-medium text-slate-900">
                      {order.orderReference}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {order.vendor.businessName}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{order.title}</td>
                    <td className="px-4 py-3 tabular-nums font-semibold text-slate-900">
                      {formatMinorString(
                        order.displayAmountMinor,
                        order.displayCurrency,
                        order.displayScale
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      {order.status === 'PAID' && (
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => setReceiptOrder(order)}
                        >
                          <Receipt className="h-3 w-3 text-[#0b6e5c]" />
                          Receipt
                        </Button>
                      )}
                      {order.paymentRequests[0] && (
                        <Link
                          href={`/pay/${order.paymentRequests[0].token}`}
                          className="inline-flex items-center gap-1 font-semibold text-[#0b6e5c] hover:underline"
                        >
                          Details
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Verified Digital Receipt Modal */}
      <Modal
        open={Boolean(receiptOrder)}
        onClose={() => setReceiptOrder(null)}
        title="Verified Digital Receipt"
        subtitle="Independently confirmed against vendor Open Payments Incoming Payment"
      >
        {receiptOrder && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="flex items-center gap-2.5">
                <img
                  src="/jpay-mark.png"
                  alt="JPay Verify"
                  className="h-8 w-8 object-contain"
                />
                <div>
                  <p className="font-semibold text-emerald-950">
                    JPAY VERIFY — PAYMENT VERIFIED
                  </p>
                  <p className="text-emerald-800">
                    {receiptOrder.paidAt
                      ? new Date(receiptOrder.paidAt).toLocaleString()
                      : 'Confirmed'}
                  </p>
                </div>
              </div>
              <StatusBadge status={receiptOrder.status} />
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div>
                <p className="text-slate-500">Vendor</p>
                <p className="font-semibold text-slate-900">
                  {receiptOrder.vendor.businessName}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Order Reference</p>
                <p className="font-mono font-semibold text-slate-900">
                  {receiptOrder.orderReference}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Campus Amount</p>
                <p className="text-base font-bold tabular-nums text-slate-950">
                  {formatMinorString(
                    receiptOrder.displayAmountMinor,
                    receiptOrder.displayCurrency,
                    receiptOrder.displayScale
                  )}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Open Payments Settlement</p>
                <p className="text-base font-bold tabular-nums text-[#0b6e5c]">
                  {formatMinorString(
                    receiptOrder.settlementAmountMinor,
                    receiptOrder.settlementAssetCode,
                    receiptOrder.settlementAssetScale
                  )}
                </p>
              </div>
            </div>

            {receiptOrder.incomingPayments[0] && (
              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <p className="mb-1 text-[11px] font-medium text-slate-500">
                  Vendor Incoming Payment Resource ID
                </p>
                <p className="font-mono text-[11px] text-slate-700 break-all">
                  {receiptOrder.incomingPayments[0].openPaymentsResourceId}
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 no-print">
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" />
                Print Receipt
              </Button>
              <Button size="sm" onClick={() => setReceiptOrder(null)}>
                Done
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
