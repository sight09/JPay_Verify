'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  FileCheck,
  Search,
  Download,
  ShieldCheck,
  RefreshCw,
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
import { StatusBadge } from '@/components/ui/status-badge';
import { formatMinorString } from '@/lib/utils';

interface VendorOrder {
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
  studentUser?: {
    fullName: string;
    email: string;
  } | null;
  paymentRequests: Array<{ token: string }>;
}

export default function VendorHistoryPage() {
  const [businessName, setBusinessName] = useState('');
  const [orders, setOrders] = useState<VendorOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ledgerFilter, setLedgerFilter] = useState<
    'ALL' | 'PAID' | 'PENDING' | 'ALERTS' | 'EXPIRED'
  >('ALL');
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch('/api/vendor/dashboard');
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Please sign in as a Vendor.');
        return;
      }
      setBusinessName(json.vendor?.businessName ?? '');
      setOrders(json.orders ?? []);
      setError(null);
    } catch {
      setError('Failed to load vendor reconciliation ledger');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (ledgerFilter === 'PAID' && o.status !== 'PAID') return false;
      if (
        ledgerFilter === 'PENDING' &&
        ![
          'CREATED',
          'AWAITING_PAYMENT',
          'PAYMENT_PENDING',
          'AUTHORIZATION_REQUIRED',
          'AUTHORIZED',
          'PROCESSING',
        ].includes(o.status)
      ) {
        return false;
      }
      if (
        ledgerFilter === 'ALERTS' &&
        !['NOT_CONFIRMED', 'PARTIAL', 'FAILED', 'DECLINED'].includes(o.status)
      ) {
        return false;
      }
      if (ledgerFilter === 'EXPIRED' && o.status !== 'EXPIRED') return false;

      if (ledgerSearch.trim()) {
        const q = ledgerSearch.toLowerCase();
        return (
          o.orderReference.toLowerCase().includes(q) ||
          o.title.toLowerCase().includes(q) ||
          (o.studentUser?.fullName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, ledgerFilter, ledgerSearch]);

  async function handleVerify(orderId: string) {
    setVerifyingId(orderId);
    setVerifyMsg(null);
    try {
      const res = await fetch(`/api/orders/${orderId}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (res.ok && json.verification) {
        setVerifyMsg(
          `${json.verification.orderReference}: ${json.verification.outcome} → ${json.verification.newStatus}`
        );
      } else {
        setVerifyMsg(json.error || 'Verification failed');
      }
      await loadData();
    } finally {
      setVerifyingId(null);
    }
  }

  function handleExportCsv() {
    if (!filteredOrders.length) return;
    const header = [
      'OrderReference',
      'Title',
      'DisplayAmountETB',
      'SettlementAmount',
      'SettlementCurrency',
      'Status',
      'Student',
      'CreatedAt',
      'PaidAt',
    ].join(',');
    const rows = filteredOrders.map((o) =>
      [
        o.orderReference,
        `"${o.title.replace(/"/g, '""')}"`,
        formatMinorString(o.displayAmountMinor, '', o.displayScale).trim(),
        formatMinorString(o.settlementAmountMinor, '', o.settlementAssetScale).trim(),
        o.settlementAssetCode,
        o.status,
        `"${(o.studentUser?.fullName || '').replace(/"/g, '""')}"`,
        o.createdAt,
        o.paidAt || '',
      ].join(',')
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jpay-reconciliation-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading) return <DashboardSkeleton />;

  if (error) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardHeader>
          <CardTitle>Vendor Ledger Access Required</CardTitle>
          <CardDescription>{error}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Link
            href="/login"
            className="rounded-xl bg-[#0b6e5c] px-4 py-2 text-sm font-semibold text-white"
          >
            Sign in as Vendor
          </Link>
          <Link
            href="/vendor"
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
          >
            Back to Vendor POS
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/vendor"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0b6e5c] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Vendor POS
          </Link>
          <h1 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
            Transaction History &amp; Reconciliation
          </h1>
          <p className="text-xs text-slate-500">
            {businessName} • Complete order ledger, verification checks, and CSV
            export
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadData}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleExportCsv}
            disabled={filteredOrders.length === 0}
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
        </div>
      </div>

      {verifyMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-950">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#0b6e5c]" />
          <span>{verifyMsg}</span>
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 lg:max-w-xs">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder="Search ref, item, student..."
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-xs focus:border-[#0b6e5c] focus:outline-none"
              />
            </div>

            <div className="flex overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs">
              {(
                [
                  ['ALL', `All (${orders.length})`],
                  ['PAID', 'Paid'],
                  ['PENDING', 'Pending'],
                  ['ALERTS', 'Alerts'],
                  ['EXPIRED', 'Expired'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setLedgerFilter(key)}
                  className={`rounded-lg px-3 py-1.5 font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    ledgerFilter === key
                      ? 'bg-white text-slate-950 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {filteredOrders.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<FileCheck className="h-5 w-5" />}
                title="No matching orders"
                description="Create a payment order on Vendor POS or adjust your filter."
                action={
                  <Link
                    href="/vendor"
                    className="rounded-xl bg-[#0b6e5c] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Create Order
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
                        <p className="font-mono text-[11px] text-slate-500">
                          {order.orderReference}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-bold tabular-nums text-slate-950">
                          {formatMinorString(
                            order.displayAmountMinor,
                            order.displayCurrency,
                            order.displayScale
                          )}
                        </p>
                        <p className="text-[11px] tabular-nums text-slate-500">
                          {formatMinorString(
                            order.settlementAmountMinor,
                            order.settlementAssetCode,
                            order.settlementAssetScale
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-600">
                        {order.studentUser?.fullName || 'Unclaimed QR'}
                      </span>
                      <StatusBadge status={order.status} />
                    </div>
                    <div className="flex justify-end pt-1">
                      <Button
                        size="xs"
                        variant="outline"
                        disabled={verifyingId === order.id}
                        onClick={() => handleVerify(order.id)}
                      >
                        <ShieldCheck className="h-3 w-3 text-[#0b6e5c]" />
                        {verifyingId === order.id
                          ? 'Verifying...'
                          : 'Re-Verify'}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Reconciliation Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Reference</th>
                      <th className="px-4 py-3 font-semibold">Item</th>
                      <th className="px-4 py-3 font-semibold">Amount (ETB)</th>
                      <th className="px-4 py-3 font-semibold">Settlement</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Student</th>
                      <th className="px-4 py-3 font-semibold text-right">
                        Actions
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
                          {order.title}
                        </td>
                        <td className="px-4 py-3 tabular-nums font-semibold text-slate-950">
                          {formatMinorString(
                            order.displayAmountMinor,
                            order.displayCurrency,
                            order.displayScale
                          )}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-slate-600">
                          {formatMinorString(
                            order.settlementAmountMinor,
                            order.settlementAssetCode,
                            order.settlementAssetScale
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={order.status} />
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {order.studentUser?.fullName || '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            size="xs"
                            variant="outline"
                            disabled={verifyingId === order.id}
                            onClick={() => handleVerify(order.id)}
                          >
                            {verifyingId === order.id ? 'Checking...' : 'Verify'}
                          </Button>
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
    </div>
  );
}
