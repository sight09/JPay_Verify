'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  Users,
  Store,
  ShieldAlert,
  Activity,
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Settings,
  BarChart3,
  TrendingUp,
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
import { StatCard } from '@/components/ui/stat-card';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatMinorString } from '@/lib/utils';

interface AdminDashboardData {
  users: Array<{
    id: string;
    email: string;
    fullName: string;
    role: string;
    isActive: boolean;
    createdAt: string;
  }>;
  vendors: Array<{
    id: string;
    businessName: string;
    category: string;
    campusLocation: string;
    status: string;
    owner: { email: string; fullName: string };
    _count: { orders: number };
  }>;
  orders: Array<{
    id: string;
    orderReference: string;
    title: string;
    displayAmountMinor: string;
    displayCurrency: string;
    displayScale: number;
    status: string;
    paymentMode: string;
    createdAt: string;
    vendor: { businessName: string };
    studentUser: { fullName: string } | null;
  }>;
  verificationLogs: Array<{
    id: string;
    step: string;
    status: string;
    message: string;
    createdAt: string;
    order: { orderReference: string };
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string;
    previousState: string | null;
    newState: string | null;
    createdAt: string;
    actorUser: { email: string; role: string } | null;
  }>;
  webhookEvents: Array<{
    id: string;
    externalEventId: string;
    eventType: string;
    signatureValid: boolean;
    processed: boolean;
    receivedAt: string;
  }>;
  suspiciousActivity: {
    failedVerifications: Array<{
      id: string;
      outcome: string;
      order: { orderReference: string };
      vendor: { businessName: string };
      createdAt: string;
    }>;
    securityAlerts: Array<{
      id: string;
      action: string;
      entityId: string;
      createdAt: string;
    }>;
  };
  systemConfig: {
    activePaymentMode: 'SIMULATION' | 'REAL_TEST_INTEGRATION';
    etbToUsdRateMilli: number;
    defaultExpiryMins: number;
  } | null;
  health: {
    activeMode: string;
    simulation: { reachable: boolean; details: string };
    realTestIntegration: { reachable: boolean; details: string };
  };
}

export default function AdminPortalPage() {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [activeTab, setActiveTab] = useState<
    'overview' | 'vendors' | 'logs' | 'audit' | 'users'
  >('overview');
  const [configNotice, setConfigNotice] = useState<string | null>(null);

  const loadAdmin = useCallback(async () => {
    const qs = new URLSearchParams();
    if (searchQuery) qs.set('q', searchQuery);
    if (statusFilter) qs.set('status', statusFilter);

    const res = await fetch(`/api/admin/dashboard?${qs.toString()}`);
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Admin permission required.');
      setLoading(false);
      return;
    }
    setData(json);
    setError(null);
    setLoading(false);
  }, [searchQuery, statusFilter]);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  const analytics = useMemo(() => {
    if (!data) {
      return {
        paidEtbMinor: '0',
        paidCount: 0,
        pendingCount: 0,
        failedCount: 0,
        otherCount: 0,
        pendingVendors: 0,
        total: 0,
      };
    }
    let paidEtb = 0n;
    let paidCount = 0;
    let pendingCount = 0;
    let failedCount = 0;
    let otherCount = 0;

    for (const o of data.orders) {
      if (o.status === 'PAID') {
        paidCount += 1;
        paidEtb += BigInt(o.displayAmountMinor || 0);
      } else if (
        [
          'AWAITING_PAYMENT',
          'AUTHORIZATION_REQUIRED',
          'AUTHORIZED',
          'PAYMENT_PENDING',
          'PROCESSING',
          'CREATED',
        ].includes(o.status)
      ) {
        pendingCount += 1;
      } else if (
        ['FAILED', 'DECLINED', 'PARTIAL', 'NOT_CONFIRMED'].includes(o.status)
      ) {
        failedCount += 1;
      } else {
        otherCount += 1;
      }
    }
    const pendingVendors = data.vendors.filter((v) => v.status === 'PENDING').length;

    return {
      paidEtbMinor: paidEtb.toString(),
      paidCount,
      pendingCount,
      failedCount,
      otherCount,
      pendingVendors,
      total: data.orders.length,
    };
  }, [data]);

  async function handleVendorStatus(
    vendorId: string,
    status: 'APPROVED' | 'SUSPENDED'
  ) {
    await fetch(`/api/admin/vendors/${vendorId}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    await loadAdmin();
  }

  async function handleToggleMode(
    mode: 'SIMULATION' | 'REAL_TEST_INTEGRATION'
  ) {
    setConfigNotice(null);
    const res = await fetch('/api/admin/config', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ activePaymentMode: mode }),
    });
    const json = await res.json();
    if (!res.ok) {
      setConfigNotice(json.error || 'Could not update payment mode');
    } else {
      setConfigNotice(`Payment mode switched to ${mode}`);
    }
    await loadAdmin();
  }

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error || !data) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardHeader>
          <CardTitle>Admin &amp; Compliance Portal Restricted</CardTitle>
          <CardDescription>{error}</CardDescription>
        </CardHeader>
        <CardContent className="flex gap-3">
          <Link
            href="/login"
            className="rounded-lg bg-[#0b6e5c] px-4 py-2 text-sm font-medium text-white hover:bg-[#09594b]"
          >
            Sign in as Admin
          </Link>
        </CardContent>
      </Card>
    );
  }

  const pct = (count: number) =>
    analytics.total > 0 ? Math.round((count / analytics.total) * 100) : 0;

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0b1220] text-emerald-300">
            <LayoutDashboard className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
              Admin &amp; Compliance Console
            </h1>
            <p className="text-xs text-slate-500 sm:text-sm">
              Campus treasury oversight, vendor approvals, verification logs, and
              system health
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={loadAdmin}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {/* Real KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Verified Campus Volume"
          value={formatMinorString(analytics.paidEtbMinor, 'ETB', 2)}
          subtext={`${analytics.paidCount} verified PAID orders`}
          tone="success"
          icon={<TrendingUp className="h-4 w-4 text-emerald-700" />}
        />
        <StatCard
          label="Monitored Orders"
          value={analytics.total}
          subtext={`${analytics.pendingCount} pending • ${analytics.failedCount} flagged`}
          icon={<BarChart3 className="h-4 w-4 text-slate-600" />}
        />
        <StatCard
          label="Vendor Approvals Needed"
          value={analytics.pendingVendors}
          subtext={`${data.vendors.length} total campus vendors`}
          tone={analytics.pendingVendors > 0 ? 'warning' : 'default'}
          icon={<Store className="h-4 w-4 text-amber-700" />}
        />
        <StatCard
          label="Security &amp; Verification Alerts"
          value={
            data.suspiciousActivity.failedVerifications.length +
            data.suspiciousActivity.securityAlerts.length
          }
          subtext={`${data.suspiciousActivity.securityAlerts.length} blocked status override(s)`}
          tone="danger"
          icon={<ShieldAlert className="h-4 w-4 text-rose-700" />}
        />
      </div>

      {/* Distribution Analytics Bar + Health & Config */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <BarChart3 className="h-4 w-4 text-[#0b6e5c]" />
              Order Outcome Distribution
            </CardTitle>
            <CardDescription>Live breakdown from PostgreSQL</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                style={{ width: `${pct(analytics.paidCount)}%` }}
                className="bg-emerald-600"
                title={`Paid: ${analytics.paidCount}`}
              />
              <div
                style={{ width: `${pct(analytics.pendingCount)}%` }}
                className="bg-sky-500"
                title={`Pending: ${analytics.pendingCount}`}
              />
              <div
                style={{ width: `${pct(analytics.failedCount)}%` }}
                className="bg-rose-500"
                title={`Failed/Flagged: ${analytics.failedCount}`}
              />
              <div
                style={{ width: `${pct(analytics.otherCount)}%` }}
                className="bg-slate-400"
                title={`Expired/Other: ${analytics.otherCount}`}
              />
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <span className="flex items-center gap-1.5 text-slate-700">
                <span className="h-2 w-2 rounded-full bg-emerald-600" />
                Paid: <strong>{analytics.paidCount}</strong> ({pct(analytics.paidCount)}%)
              </span>
              <span className="flex items-center gap-1.5 text-slate-700">
                <span className="h-2 w-2 rounded-full bg-sky-500" />
                Pending: <strong>{analytics.pendingCount}</strong>
              </span>
              <span className="flex items-center gap-1.5 text-slate-700">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                Flagged: <strong>{analytics.failedCount}</strong>
              </span>
              <span className="flex items-center gap-1.5 text-slate-700">
                <span className="h-2 w-2 rounded-full bg-slate-400" />
                Expired: <strong>{analytics.otherCount}</strong>
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Activity className="h-4 w-4 text-[#0b6e5c]" />
              Integration Health
            </CardTitle>
            <CardDescription>Open Payments &amp; Rafiki connectivity</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
              <span className="font-medium text-slate-700">Simulation Adapter</span>
              <span className="font-semibold text-emerald-700">
                {data.health.simulation.reachable ? 'Operational' : 'Down'}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
              <span className="font-medium text-slate-700">Rafiki Testnet</span>
              <span
                className={`font-semibold ${
                  data.health.realTestIntegration.reachable
                    ? 'text-emerald-700'
                    : 'text-amber-700'
                }`}
              >
                {data.health.realTestIntegration.reachable
                  ? 'Connected'
                  : 'Offline / Unconfigured'}
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500">
              {data.health.realTestIntegration.details}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Settings className="h-4 w-4 text-[#0b6e5c]" />
              Payment Mode Configuration
            </CardTitle>
            <CardDescription>Switch between Simulation &amp; Rafiki</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Active Mode</span>
              <StatusBadge status={data.health.activeMode} />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={
                  data.health.activeMode === 'SIMULATION'
                    ? 'primary'
                    : 'outline'
                }
                onClick={() => handleToggleMode('SIMULATION')}
              >
                SIMULATION
              </Button>
              <Button
                size="sm"
                variant={
                  data.health.activeMode === 'REAL_TEST_INTEGRATION'
                    ? 'primary'
                    : 'outline'
                }
                onClick={() => handleToggleMode('REAL_TEST_INTEGRATION')}
              >
                REAL_TEST_INTEGRATION
              </Button>
            </div>
            {configNotice && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900">
                {configNotice}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Navigation Tabs */}
      <div className="flex w-full overflow-x-auto gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 sm:w-fit">
        {[
          ['overview', 'Transactions & Alerts'],
          ['vendors', `Vendors (${data.vendors.length})`],
          ['logs', 'Verification Logs'],
          ['audit', 'Audit & Webhooks'],
          ['users', `Users (${data.users.length})`],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setActiveTab(key as typeof activeTab)}
            className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
              activeTab === key
                ? 'bg-[#0b1220] text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <CardTitle>Transaction Monitoring</CardTitle>
                <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 w-full sm:w-auto">
                  <div className="relative min-w-0 flex-1 sm:flex-initial">
                    <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search reference or title..."
                      className="w-full min-w-0 rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs focus:border-[#0b6e5c] focus:outline-none"
                    />
                  </div>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="w-full sm:w-auto rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-[#0b6e5c] focus:outline-none"
                  >
                    <option value="">All Statuses</option>
                    <option value="PAID">PAID</option>
                    <option value="AWAITING_PAYMENT">AWAITING_PAYMENT</option>
                    <option value="AUTHORIZATION_REQUIRED">AUTHORIZATION_REQUIRED</option>
                    <option value="PAYMENT_PENDING">PAYMENT_PENDING</option>
                    <option value="NOT_CONFIRMED">NOT_CONFIRMED</option>
                    <option value="PARTIAL">PARTIAL</option>
                    <option value="DECLINED">DECLINED</option>
                    <option value="FAILED">FAILED</option>
                    <option value="EXPIRED">EXPIRED</option>
                  </select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {data.orders.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={<BarChart3 className="h-5 w-5" />}
                    title="No matching orders"
                    description="Adjust search or status filter criteria."
                  />
                </div>
              ) : (
                <>
                  <div className="divide-y divide-slate-100 md:hidden">
                    {data.orders.map((o) => (
                      <div key={o.id} className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {o.title}
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              {o.vendor.businessName}
                            </p>
                          </div>
                          <span className="shrink-0 text-sm font-bold tabular-nums text-slate-950">
                            {formatMinorString(
                              o.displayAmountMinor,
                              o.displayCurrency,
                              o.displayScale
                            )}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-slate-500">
                            {o.orderReference}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <StatusBadge status={o.paymentMode} />
                            <StatusBadge status={o.status} />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Reference</th>
                          <th className="px-4 py-3 font-semibold">Vendor</th>
                          <th className="px-4 py-3 font-semibold">Item</th>
                          <th className="px-4 py-3 font-semibold">Amount</th>
                          <th className="px-4 py-3 font-semibold">Mode</th>
                          <th className="px-4 py-3 font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.orders.map((o) => (
                          <tr key={o.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-mono font-medium text-slate-900">
                              {o.orderReference}
                            </td>
                            <td className="px-4 py-3 text-slate-700">
                              {o.vendor.businessName}
                            </td>
                            <td className="px-4 py-3 text-slate-700">{o.title}</td>
                            <td className="px-4 py-3 tabular-nums font-semibold">
                              {formatMinorString(
                                o.displayAmountMinor,
                                o.displayCurrency,
                                o.displayScale
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <StatusBadge status={o.paymentMode} />
                            </td>
                            <td className="px-4 py-3">
                              <StatusBadge status={o.status} />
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

          <Card>
            <CardHeader>
              <CardTitle>Suspicious &amp; Non-Confirmed Activity</CardTitle>
              <CardDescription>
                Blocked status overrides and failed verification attempts
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2 text-xs">
              <div className="space-y-2">
                <h4 className="font-semibold text-slate-700">
                  Failed / Partial / Unconfirmed Verifications
                </h4>
                {data.suspiciousActivity.failedVerifications.length === 0 ? (
                  <p className="text-slate-500">
                    No failed verification attempts recorded yet.
                  </p>
                ) : (
                  data.suspiciousActivity.failedVerifications
                    .slice(0, 8)
                    .map((a) => (
                      <div
                        key={a.id}
                        className="rounded-xl border border-amber-200 bg-amber-50/70 p-3"
                      >
                        <p className="font-mono font-semibold text-amber-950">
                          {a.outcome} — {a.order.orderReference}
                        </p>
                        <p className="text-amber-800">{a.vendor.businessName}</p>
                      </div>
                    ))
                )}
              </div>
              <div className="space-y-2">
                <h4 className="font-semibold text-slate-700">
                  Blocked Security Events
                </h4>
                {data.suspiciousActivity.securityAlerts.length === 0 ? (
                  <p className="text-slate-500">
                    No blocked security events recorded.
                  </p>
                ) : (
                  data.suspiciousActivity.securityAlerts.slice(0, 8).map((s) => (
                    <div
                      key={s.id}
                      className="rounded-xl border border-rose-200 bg-rose-50/70 p-3"
                    >
                      <p className="font-mono font-semibold text-rose-950">
                        {s.action}
                      </p>
                      <p className="text-rose-700">
                        Target: {s.entityId} •{' '}
                        {new Date(s.createdAt).toLocaleString()}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'vendors' && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Store className="h-4 w-4 text-[#0b6e5c]" />
              <CardTitle>Campus Vendor Directory &amp; Approvals</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-slate-100 md:hidden">
              {data.vendors.map((v) => (
                <div key={v.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {v.businessName}
                      </p>
                      <p className="text-xs text-slate-500">{v.campusLocation}</p>
                      <p className="text-[11px] text-slate-500">{v.owner.email}</p>
                    </div>
                    <StatusBadge status={v.status} />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-slate-500">
                      Orders: <strong className="tabular-nums">{v._count.orders}</strong>
                    </span>
                    <div className="space-x-2">
                      {v.status !== 'APPROVED' && (
                        <Button
                          size="xs"
                          onClick={() => handleVendorStatus(v.id, 'APPROVED')}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve
                        </Button>
                      )}
                      {v.status === 'APPROVED' && (
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => handleVendorStatus(v.id, 'SUSPENDED')}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Suspend
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Business</th>
                    <th className="px-4 py-3 font-semibold">Location</th>
                    <th className="px-4 py-3 font-semibold">Owner</th>
                    <th className="px-4 py-3 font-semibold">Orders</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.vendors.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {v.businessName}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {v.campusLocation}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{v.owner.email}</td>
                      <td className="px-4 py-3 tabular-nums">{v._count.orders}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={v.status} />
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        {v.status !== 'APPROVED' && (
                          <Button
                            size="xs"
                            onClick={() => handleVendorStatus(v.id, 'APPROVED')}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve
                          </Button>
                        )}
                        {v.status === 'APPROVED' && (
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => handleVendorStatus(v.id, 'SUSPENDED')}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Suspend
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === 'logs' && (
        <Card>
          <CardHeader>
            <CardTitle>Payment Verification Logs</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {data.verificationLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-2.5"
              >
                <div>
                  <span className="font-mono font-semibold text-slate-900">
                    {log.order.orderReference} • {log.step}
                  </span>
                  <p className="mt-0.5 text-slate-600">{log.message}</p>
                </div>
                <StatusBadge
                  status={
                    log.status === 'PASS'
                      ? 'APPROVED'
                      : log.status === 'FAIL'
                      ? 'FAILED'
                      : 'CREATED'
                  }
                />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {activeTab === 'audit' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Immutable Audit Trail</CardTitle>
            </CardHeader>
            <CardContent className="max-h-96 space-y-2 overflow-y-auto text-xs">
              {data.auditLogs.map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl border border-slate-100 bg-slate-50/60 p-3"
                >
                  <div className="flex justify-between font-mono font-semibold text-slate-900">
                    <span>{a.action}</span>
                    <span className="text-slate-400">
                      {new Date(a.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="mt-0.5 text-slate-600">
                    {a.entityType}:{a.entityId.slice(0, 14)} •{' '}
                    {a.actorUser?.email || 'SYSTEM'}
                    {a.previousState || a.newState
                      ? ` (${a.previousState ?? '—'} → ${a.newState ?? '—'})`
                      : ''}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Rafiki Webhook Event Log</CardTitle>
            </CardHeader>
            <CardContent className="max-h-96 space-y-2 overflow-y-auto text-xs">
              {data.webhookEvents.length === 0 ? (
                <EmptyState
                  title="No webhook events yet"
                  description="Delivered Rafiki or simulated webhook events will appear here."
                />
              ) : (
                data.webhookEvents.map((w) => (
                  <div
                    key={w.id}
                    className="rounded-xl border border-slate-100 bg-slate-50/60 p-3"
                  >
                    <div className="flex justify-between font-mono font-semibold">
                      <span>{w.eventType}</span>
                      <span
                        className={
                          w.signatureValid ? 'text-emerald-700' : 'text-rose-600'
                        }
                      >
                        {w.signatureValid ? 'SIG VALID' : 'SIG INVALID'}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-slate-500">
                      Event ID: {w.externalEventId}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'users' && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#0b6e5c]" />
              <CardTitle>Registered Users</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-slate-100 md:hidden">
              {data.users.map((u) => (
                <div key={u.id} className="flex items-center justify-between gap-2 p-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {u.fullName}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500 truncate">
                      {u.email}
                    </p>
                  </div>
                  <StatusBadge status={u.role} />
                </div>
              ))}
            </div>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Full Name</th>
                    <th className="px-4 py-3 font-semibold">Email</th>
                    <th className="px-4 py-3 font-semibold">Role</th>
                    <th className="px-4 py-3 font-semibold">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {u.fullName}
                      </td>
                      <td className="px-4 py-3 font-mono">{u.email}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={u.role} />
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
