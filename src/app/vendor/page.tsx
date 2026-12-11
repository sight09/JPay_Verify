'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  QrCode,
  RefreshCw,
  CheckCircle2,
  ShieldCheck,
  Store,
  Plus,
  Wallet,
  AlertCircle,
  Maximize2,
  ExternalLink,
  Clock,
  TrendingUp,
  History,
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
import { ExpiryCountdown } from '@/components/ui/countdown';
import { DashboardSkeleton, EmptyState } from '@/components/ui/empty-state';
import { Modal } from '@/components/ui/modal';
import { StatCard } from '@/components/ui/stat-card';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatMinorString } from '@/lib/utils';

interface VendorOrder {
  id: string;
  orderReference: string;
  title: string;
  description: string | null;
  displayAmountMinor: string;
  displayCurrency: string;
  displayScale: number;
  settlementAmountMinor: string;
  settlementAssetCode: string;
  settlementAssetScale: number;
  status: string;
  paymentMode: string;
  expiresAt: string;
  paidAt: string | null;
  createdAt: string;
  metadata?: { qrDataUrl?: string };
  paymentRequests: Array<{ token: string; paymentUrl: string }>;
  incomingPayments: Array<{
    openPaymentsResourceId: string;
    receivedAmountMinor: string;
    incomingAmountMinor: string;
    assetCode: string;
    assetScale: number;
    completed: boolean;
  }>;
  verificationLogs: Array<{
    id: string;
    step: string;
    status: string;
    message: string;
    createdAt: string;
  }>;
}

interface VendorDashboardData {
  vendor: {
    id: string;
    businessName: string;
    category: string;
    campusLocation: string;
    status: string;
    wallets: Array<{
      isPrimary: boolean;
      walletAddress: {
        paymentPointer: string;
        walletAddressUrl: string;
        assetCode: string;
        providerName: string;
      };
    }>;
    products: Array<{
      id: string;
      name: string;
      description: string | null;
      priceMinor: string;
    }>;
  };
  orders: VendorOrder[];
  activePaymentMode: string;
  metrics: {
    totalOrders: number;
    paidCount: number;
    pendingCount: number;
    alertCount: number;
    verifiedEtbMinor: string;
    verifiedSettlementMinor: string;
    settlementAssetCode: string;
  };
}

export default function VendorPortalPage() {
  const [data, setData] = useState<VendorDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [amountDecimal, setAmountDecimal] = useState('95.00');
  const [expiryMinutes, setExpiryMinutes] = useState('15');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [walletPointer, setWalletPointer] = useState('');
  const [walletMsg, setWalletMsg] = useState<string | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [verifyFeedback, setVerifyFeedback] = useState<string | null>(null);

  const [livePolling, setLivePolling] = useState(true);
  const [qrModalOpen, setQrModalOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch('/api/vendor/dashboard');
      const json = await res.json();
      if (!res.ok) {
        setError(
          json.error || 'Please sign in as a Vendor to access this portal.'
        );
        setLoading(false);
        return;
      }
      setData(json);
      setSelectedOrderId((prev) => prev ?? json.orders?.[0]?.id ?? null);
      setError(null);
    } catch {
      setError('Failed to fetch vendor dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const selectedOrder = useMemo(() => {
    if (!data) return null;
    return (
      data.orders.find((o) => o.id === selectedOrderId) ??
      data.orders[0] ??
      null
    );
  }, [data, selectedOrderId]);

  useEffect(() => {
    if (!livePolling || !selectedOrder || selectedOrder.status === 'PAID') {
      return;
    }
    const id = setInterval(() => {
      loadDashboard();
    }, 5000);
    return () => clearInterval(id);
  }, [livePolling, selectedOrder, loadDashboard]);

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setCreateError(null);
    setVerifyFeedback(null);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': `ui_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        },
        body: JSON.stringify({
          vendorId: data?.vendor.id,
          title: title.trim() || 'Campus Order',
          description,
          amountDecimal,
          displayCurrency: 'ETB',
          expiryMinutes: Number(expiryMinutes) || 15,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        const msg = json.error || 'Could not create order';
        setCreateError(msg);
        setVerifyFeedback(msg);
        return;
      }
      setTitle('');
      setDescription('');
      await loadDashboard();
      if (json.order?.id) {
        setSelectedOrderId(json.order.id);
        setVerifyFeedback(
          `Order ${json.order.orderReference} created with QR code & checkout link.`
        );
      }
    } catch {
      setCreateError('Network error while creating order');
    } finally {
      setCreating(false);
    }
  }

  async function handleVerifyOrder(orderId: string) {
    setVerifyingId(orderId);
    setVerifyFeedback(null);
    try {
      const res = await fetch(`/api/orders/${orderId}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) {
        setVerifyFeedback(json.error || 'Verification failed');
      } else {
        setVerifyFeedback(
          `Verification Engine: ${json.verification.outcome} → Order status ${json.verification.newStatus} (${json.verification.message})`
        );
      }
      await loadDashboard();
    } finally {
      setVerifyingId(null);
    }
  }

  async function handleConfigureWallet(e: React.FormEvent) {
    e.preventDefault();
    setWalletMsg(null);
    const res = await fetch('/api/vendor/wallet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentPointer: walletPointer }),
    });
    const json = await res.json();
    if (!res.ok) {
      setWalletMsg(json.error || 'Wallet discovery failed');
    } else {
      setWalletMsg(
        `Connected wallet ${json.vendorWallet.walletAddress.paymentPointer} (${json.vendorWallet.walletAddress.assetCode})`
      );
      setWalletPointer('');
      await loadDashboard();
    }
  }

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error || !data) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardHeader>
          <CardTitle>Vendor POS Access Required</CardTitle>
          <CardDescription>{error}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Link
            href="/login"
            className="rounded-xl bg-[#0b6e5c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#09594b]"
          >
            Sign in as Campus Vendor
          </Link>
          <Link
            href="/demo"
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Open Demo Lab
          </Link>
        </CardContent>
      </Card>
    );
  }

  const primaryWallet =
    data.vendor.wallets.find((w) => w.isPrimary) ?? data.vendor.wallets[0];

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Merchant Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6 lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-[#0b6e5c] border border-emerald-200">
              <Store className="h-4.5 w-4.5" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
              {data.vendor.businessName}
            </h1>
            <StatusBadge status={data.vendor.status} />
          </div>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            {data.vendor.category} • {data.vendor.campusLocation}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/vendor/history"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b1220] px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-slate-800"
          >
            <History className="h-3.5 w-3.5 text-emerald-300" />
            <span>History &amp; Reconciliation</span>
            <span className="rounded-full bg-white/15 px-1.5 py-0.5 font-mono text-[10px]">
              {data.metrics.totalOrders}
            </span>
          </Link>

          <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={livePolling}
              onChange={(e) => setLivePolling(e.target.checked)}
              className="accent-[#0b6e5c]"
            />
            Live Refresh
          </label>
          <Button variant="outline" size="sm" onClick={loadDashboard}>
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Real DB Metrics */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Verified Revenue"
          value={formatMinorString(data.metrics.verifiedEtbMinor, 'ETB', 2)}
          subtext="Verified PAID orders only"
          tone="success"
          icon={<TrendingUp className="h-4 w-4 text-emerald-700" />}
        />
        <StatCard
          label={`Settlement (${data.metrics.settlementAssetCode})`}
          value={formatMinorString(
            data.metrics.verifiedSettlementMinor,
            data.metrics.settlementAssetCode,
            2
          )}
          subtext="Confirmed Open Payments total"
          icon={<Wallet className="h-4 w-4 text-slate-600" />}
        />
        <StatCard
          label="Paid / Pending"
          value={
            <>
              {data.metrics.paidCount}{' '}
              <span className="text-sm font-medium text-slate-500">
                / {data.metrics.pendingCount}
              </span>
            </>
          }
          subtext={`Total orders: ${data.metrics.totalOrders}`}
          tone="info"
          icon={<Clock className="h-4 w-4 text-sky-700" />}
        />
        <StatCard
          label="Alerts"
          value={data.metrics.alertCount}
          subtext="Unconfirmed / Partial / Failed"
          tone={data.metrics.alertCount > 0 ? 'warning' : 'default'}
          icon={<AlertCircle className="h-4 w-4 text-amber-700" />}
        />
      </div>

      {verifyFeedback && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-950">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#0b6e5c]" />
          <span>{verifyFeedback}</span>
        </div>
      )}

      {/* POS Order Creator + Active QR Checkout Display */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-[#0b6e5c]" />
              New Payment Order &amp; QR
            </CardTitle>
            <CardDescription>
              Creates a vendor Incoming Payment before generating the QR code
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.vendor.products.length > 0 && (
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Quick-Fill Campus Menu
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {data.vendor.products.map((prod) => (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => {
                        setTitle(prod.name);
                        setDescription(prod.description || '');
                        setAmountDecimal(
                          (Number(prod.priceMinor) / 100).toFixed(2)
                        );
                      }}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#0b6e5c] hover:bg-emerald-50/60 cursor-pointer"
                    >
                      {prod.name} •{' '}
                      <span className="tabular-nums font-semibold">
                        {(Number(prod.priceMinor) / 100).toFixed(2)} ETB
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleCreateOrder} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Item / Service Title
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Beyaynetu Lunch Special"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0b6e5c] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Description (optional)
                </label>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Counter 2 pickup"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0b6e5c] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Amount (ETB)
                  </label>
                  <input
                    required
                    value={amountDecimal}
                    onChange={(e) => setAmountDecimal(e.target.value)}
                    placeholder="95.00"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm tabular-nums focus:border-[#0b6e5c] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Expiry (Minutes)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={1440}
                    value={expiryMinutes}
                    onChange={(e) => setExpiryMinutes(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm tabular-nums focus:border-[#0b6e5c] focus:outline-none"
                  />
                </div>
              </div>
              {createError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {createError}
                </div>
              )}
              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={creating}
              >
                <QrCode className="h-4 w-4" />
                {creating
                  ? 'Creating Incoming Payment & QR...'
                  : 'Generate Order & QR Code'}
              </Button>
            </form>

            {/* Wallet Configuration */}
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Wallet className="h-3.5 w-3.5 text-[#0b6e5c]" />
                Merchant Open Payments Wallet
              </div>
              {primaryWallet && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs">
                  <p className="font-mono text-slate-900 break-all">
                    {primaryWallet.walletAddress.paymentPointer}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {primaryWallet.walletAddress.providerName} • Asset:{' '}
                    {primaryWallet.walletAddress.assetCode}
                  </p>
                </div>
              )}
              <form onSubmit={handleConfigureWallet} className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={walletPointer}
                  onChange={(e) => setWalletPointer(e.target.value)}
                  placeholder="$happy-life-bank-backend/accounts/..."
                  className="min-w-0 w-full flex-1 rounded-xl border border-slate-300 px-2.5 py-2 font-mono text-xs focus:border-[#0b6e5c] focus:outline-none"
                />
                <Button type="submit" variant="outline" size="sm" className="w-full sm:w-auto shrink-0">
                  Connect
                </Button>
              </form>
              {walletMsg && (
                <p className="text-[11px] font-medium text-[#0b6e5c]">
                  {walletMsg}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Active Order QR & Verification Evidence */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="font-mono">
                    {selectedOrder
                      ? selectedOrder.orderReference
                      : 'Active QR Terminal'}
                  </CardTitle>
                  {selectedOrder && (
                    <ExpiryCountdown
                      expiresAt={selectedOrder.expiresAt}
                      isTerminal={
                        selectedOrder.status === 'PAID' ||
                        selectedOrder.status === 'EXPIRED'
                      }
                    />
                  )}
                </div>
                <CardDescription>
                  {selectedOrder
                    ? `${selectedOrder.title} • Independent verification gate`
                    : 'Create an order to display its dynamic QR code'}
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                {data.orders.length > 1 && (
                  <select
                    aria-label="Switch active order"
                    value={selectedOrder?.id ?? ''}
                    onChange={(e) => setSelectedOrderId(e.target.value)}
                    className="max-w-full min-w-0 flex-1 sm:flex-initial rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                  >
                    {data.orders.slice(0, 10).map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.orderReference} ({o.status})
                      </option>
                    ))}
                  </select>
                )}
                {selectedOrder && <StatusBadge status={selectedOrder.status} />}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {selectedOrder ? (
              <div className="grid gap-6 md:grid-cols-12">
                <div className="flex flex-col items-center space-y-3 md:col-span-5">
                  {selectedOrder.metadata?.qrDataUrl ? (
                    <div className="w-full flex flex-col items-center">
                      <img
                        src={selectedOrder.metadata.qrDataUrl}
                        alt={`QR Code for ${selectedOrder.orderReference}`}
                        className="h-48 w-48 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-2xs"
                      />
                      <button
                        type="button"
                        onClick={() => setQrModalOpen(true)}
                        className="mt-2.5 flex w-full max-w-[192px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                        Present Counter QR
                      </button>
                    </div>
                  ) : (
                    <div className="flex h-48 w-48 items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-400">
                      Sample Historical Order
                    </div>
                  )}

                  <div className="w-full space-y-1.5 text-center">
                    <p className="text-2xl font-bold tabular-nums text-slate-950">
                      {formatMinorString(
                        selectedOrder.displayAmountMinor,
                        selectedOrder.displayCurrency,
                        selectedOrder.displayScale
                      )}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      Settlement:{' '}
                      {formatMinorString(
                        selectedOrder.settlementAmountMinor,
                        selectedOrder.settlementAssetCode,
                        selectedOrder.settlementAssetScale
                      )}
                    </p>
                    {selectedOrder.paymentRequests[0] && (
                      <div className="flex flex-col gap-2 pt-2">
                        <Link
                          href={`/pay/${selectedOrder.paymentRequests[0].token}`}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0b1220] px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Open Student Checkout Link
                        </Link>
                        <CopyButton
                          value={
                            typeof window !== 'undefined'
                              ? `${window.location.origin}/pay/${selectedOrder.paymentRequests[0].token}`
                              : selectedOrder.paymentRequests[0].paymentUrl
                          }
                          label="Copy Payment URL"
                          copiedLabel="URL Copied!"
                          className="w-full justify-center py-2 rounded-xl"
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-4 md:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Verification Gate
                    </h4>
                    <Button
                      size="sm"
                      variant={
                        selectedOrder.status === 'PAID' ? 'outline' : 'primary'
                      }
                      disabled={verifyingId === selectedOrder.id}
                      onClick={() => handleVerifyOrder(selectedOrder.id)}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {verifyingId === selectedOrder.id
                        ? 'Checking...'
                        : 'Verify Incoming Payment'}
                    </Button>
                  </div>

                  {selectedOrder.status === 'PAID' ? (
                    <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-950 space-y-1">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <CheckCircle2 className="h-4 w-4 text-[#0b6e5c]" />
                        VERIFIED — Safe to Release Goods / Service
                      </div>
                      <p className="text-emerald-800">
                        Paid at{' '}
                        {selectedOrder.paidAt
                          ? new Date(selectedOrder.paidAt).toLocaleString()
                          : 'Verified'}
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950 space-y-1">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <AlertCircle className="h-4 w-4 text-amber-600" />
                        HOLD GOODS — Not Independently Verified
                      </div>
                      <p className="text-amber-800">
                        Current status: <strong>{selectedOrder.status}</strong>.
                        Do not release items based on phone screenshots.
                      </p>
                    </div>
                  )}

                  {selectedOrder.incomingPayments[0] && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-xs space-y-1">
                      <p className="font-semibold text-slate-800">
                        Open Payments Incoming Resource
                      </p>
                      <p className="font-mono text-[11px] text-slate-600 break-all">
                        {selectedOrder.incomingPayments[0].openPaymentsResourceId}
                      </p>
                      <p className="text-slate-700 tabular-nums">
                        Received:{' '}
                        <strong>
                          {formatMinorString(
                            selectedOrder.incomingPayments[0].receivedAmountMinor,
                            selectedOrder.incomingPayments[0].assetCode,
                            selectedOrder.incomingPayments[0].assetScale
                          )}
                        </strong>{' '}
                        / Expected:{' '}
                        {formatMinorString(
                          selectedOrder.incomingPayments[0].incomingAmountMinor,
                          selectedOrder.incomingPayments[0].assetCode,
                          selectedOrder.incomingPayments[0].assetScale
                        )}{' '}
                        • Completed:{' '}
                        <strong>
                          {selectedOrder.incomingPayments[0].completed
                            ? 'true'
                            : 'false'}
                        </strong>
                      </p>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Live Audit Timeline
                      </h4>
                      <Link
                        href="/vendor/history"
                        className="text-[11px] font-semibold text-[#0b6e5c] hover:underline"
                      >
                        Full History →
                      </Link>
                    </div>
                    <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                      {selectedOrder.verificationLogs.map((log) => (
                        <div
                          key={log.id}
                          className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[11px] font-semibold text-slate-800">
                              {log.step}
                            </span>
                            <span
                              className={`text-[10px] font-bold ${
                                log.status === 'PASS'
                                  ? 'text-emerald-700'
                                  : log.status === 'FAIL'
                                  ? 'text-rose-600'
                                  : 'text-slate-500'
                              }`}
                            >
                              {log.status}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-600">
                            {log.message}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <EmptyState
                icon={<QrCode className="h-5 w-5" />}
                title="No orders selected"
                description="Use the form on the left to generate your first Open Payments QR order."
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Large Counter QR Presentation Modal */}
      <Modal
        open={qrModalOpen && Boolean(selectedOrder?.metadata?.qrDataUrl)}
        onClose={() => setQrModalOpen(false)}
        title={data.vendor.businessName}
        subtitle={
          selectedOrder
            ? `${selectedOrder.title} • ${selectedOrder.orderReference}`
            : ''
        }
        maxWidthClass="max-w-md"
      >
        {selectedOrder?.metadata?.qrDataUrl && (
          <div className="flex flex-col items-center space-y-4 text-center">
            <div className="flex items-center gap-2">
              <StatusBadge status={selectedOrder.status} />
              <ExpiryCountdown
                expiresAt={selectedOrder.expiresAt}
                isTerminal={selectedOrder.status === 'PAID'}
              />
            </div>
            <img
              src={selectedOrder.metadata.qrDataUrl}
              alt="Counter QR Code"
              className="h-64 w-64 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs"
            />
            <div>
              <p className="text-3xl font-bold tabular-nums text-slate-950">
                {formatMinorString(
                  selectedOrder.displayAmountMinor,
                  selectedOrder.displayCurrency,
                  selectedOrder.displayScale
                )}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Ask the student to scan this QR code from the JPay Verify
                Student Portal
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
