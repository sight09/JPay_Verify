'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Receipt,
  Search,
  Printer,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { Modal } from '@/components/ui/modal';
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

export default function StudentHistoryPage() {
  const [orders, setOrders] = useState<StudentOrder[]>([]);
  const [studentName, setStudentName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusTab, setStatusTab] = useState<
    'ALL' | 'PAID' | 'PENDING' | 'FAILED'
  >('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [receiptOrder, setReceiptOrder] = useState<StudentOrder | null>(null);

  useEffect(() => {
    fetch('/api/student/dashboard')
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) {
          setError(json.error || 'Please sign in as a Student.');
          return;
        }
        setOrders(json.orders ?? []);
        setStudentName(json.student?.fullName ?? '');
      })
      .catch(() => setError('Failed to load transaction history'))
      .finally(() => setLoading(false));
  }, []);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (statusTab === 'PAID' && o.status !== 'PAID') return false;
      if (
        statusTab === 'PENDING' &&
        ![
          'AWAITING_PAYMENT',
          'AUTHORIZATION_REQUIRED',
          'AUTHORIZED',
          'PAYMENT_PENDING',
          'PROCESSING',
          'NOT_CONFIRMED',
        ].includes(o.status)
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
  }, [orders, statusTab, searchTerm]);

  if (loading) return <DashboardSkeleton />;

  if (error) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardHeader>
          <CardTitle>Student History Access Required</CardTitle>
          <CardDescription>{error}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Link
            href="/login"
            className="rounded-xl bg-[#0b6e5c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#09594b]"
          >
            Sign in as Student
          </Link>
          <Link
            href="/student"
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Back to Student Pay
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/student"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0b6e5c] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Student Pay
          </Link>
          <h1 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
            Transaction History &amp; Receipts
          </h1>
          <p className="text-xs text-slate-500">
            {studentName} • Verified Open Payments receipts and payment statuses
          </p>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search vendor, item, or JPV ref..."
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-xs focus:border-[#0b6e5c] focus:outline-none"
              />
            </div>
            <div className="flex overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs">
              {(['ALL', 'PAID', 'PENDING', 'FAILED'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusTab(tab)}
                  className={`rounded-lg px-3 py-1.5 font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    statusTab === tab
                      ? 'bg-white text-slate-950 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab === 'ALL'
                    ? `All (${orders.length})`
                    : tab === 'PAID'
                    ? 'Paid'
                    : tab === 'PENDING'
                    ? 'Pending'
                    : 'Unpaid / Failed'}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {filteredOrders.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Receipt className="h-5 w-5" />}
                title="No transactions found"
                description="Scan a vendor QR code from Student Pay or change your filter."
                action={
                  <Link
                    href="/student"
                    className="rounded-xl bg-[#0b6e5c] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Go to Student Pay
                  </Link>
                }
              />
            </div>
          ) : (
            <>
              {/* Mobile-First Card List */}
              <div className="divide-y divide-slate-100 md:hidden">
                {filteredOrders.map((order) => (
                  <div key={order.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {order.title}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {order.vendor.businessName}
                        </p>
                      </div>
                      <p className="shrink-0 text-sm font-bold tabular-nums text-slate-950">
                        {formatMinorString(
                          order.displayAmountMinor,
                          order.displayCurrency,
                          order.displayScale
                        )}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-slate-500">
                        {order.orderReference}
                      </span>
                      <StatusBadge status={order.status} />
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      {order.status === 'PAID' && (
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => setReceiptOrder(order)}
                          className="flex-1"
                        >
                          <Receipt className="h-3.5 w-3.5 text-[#0b6e5c]" />
                          Digital Receipt
                        </Button>
                      )}
                      {order.paymentRequests[0] && (
                        <Link
                          href={`/pay/${order.paymentRequests[0].token}`}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 py-1.5 text-xs font-semibold text-slate-700"
                        >
                          View Details
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Ledger Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Reference</th>
                      <th className="px-4 py-3 font-semibold">Vendor</th>
                      <th className="px-4 py-3 font-semibold">Item</th>
                      <th className="px-4 py-3 font-semibold">Amount</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">
                        Receipt &amp; Details
                      </th>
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
                        <td className="px-4 py-3 text-slate-700">
                          {order.title}
                        </td>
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
                              <CheckCircle2 className="h-3 w-3" />
                              Details
                            </Link>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Verified Digital Receipt Modal */}
      <Modal
        open={Boolean(receiptOrder)}
        onClose={() => setReceiptOrder(null)}
        title="JPay Verify — Digital Receipt"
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
