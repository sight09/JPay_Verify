'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Lock,
  RefreshCw,
  Receipt,
  Wallet,
  Printer,
  MapPin,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ExpiryCountdown } from '@/components/ui/countdown';
import { DashboardSkeleton } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatMinorString } from '@/lib/utils';

interface PaymentRequestPayload {
  id: string;
  token: string;
  expiresAt: string;
  order: {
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
    vendor: {
      id: string;
      businessName: string;
      category: string;
      campusLocation: string;
      status: string;
      settlementLabel: string;
      wallets: Array<{
        walletAddress: {
          paymentPointer: string;
          providerName: string;
          assetCode: string;
        };
      }>;
    };
    incomingPayments: Array<{
      id: string;
      openPaymentsResourceId: string;
      incomingAmountMinor: string;
      receivedAmountMinor: string;
      assetCode: string;
      assetScale: number;
      completed: boolean;
    }>;
    quotes: Array<{
      id: string;
      openPaymentsQuoteId: string;
      debitAmountMinor: string;
      debitAssetCode: string;
      debitAssetScale: number;
      receiveAmountMinor: string;
      receiveAssetCode: string;
      receiveAssetScale: number;
      feeAmountMinor: string | null;
      exchangeRateDisplay: string | null;
      expiresAt: string | null;
      status: string;
      senderWallet: { paymentPointer: string; providerName: string };
    }>;
    verificationAttempts: Array<{
      id: string;
      outcome: string;
      observedAmountMinor: string;
      expectedAmountMinor: string;
      vendorMatched: boolean;
      resourceMatched: boolean;
      notPreviouslyConsumed: boolean;
      notExpired: boolean;
      incomingCompleted: boolean;
      createdAt: string;
    }>;
    verificationLogs: Array<{
      id: string;
      step: string;
      status: string;
      message: string;
      createdAt: string;
    }>;
  };
}

export default function PayCheckoutPage() {
  const params = useParams<{ token: string }>();
  const searchParams = useSearchParams();
  const token = params.token;

  const [data, setData] = useState<PaymentRequestPayload | null>(null);
  const [user, setUser] = useState<{
    id: string;
    role: string;
    fullName: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [senderPointer, setSenderPointer] = useState(
    '$cloud-nine-wallet-backend/accounts/gfranklin'
  );
  const [busyStep, setBusyStep] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'info' | 'error' | 'success';
    text: string;
  } | null>(null);
  const [securityTestResult, setSecurityTestResult] = useState<string | null>(
    null
  );
  const [processedCallback, setProcessedCallback] = useState(false);

  const loadData = useCallback(async () => {
    const [prRes, meRes] = await Promise.all([
      fetch(`/api/payment-requests/${token}`),
      fetch('/api/auth/me'),
    ]);
    const prJson = await prRes.json();
    const meJson = await meRes.json();
    if (prRes.ok) {
      setData(prJson.paymentRequest);
    }
    setUser(meJson.user ?? null);
    setLoading(false);
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const authSessionId = searchParams.get('authSessionId');
    const interactRef = searchParams.get('interact_ref');
    const decision = searchParams.get('decision') as 'APPROVE' | 'DECLINE' | null;

    if (
      data &&
      user &&
      authSessionId &&
      interactRef &&
      !processedCallback &&
      data.order.status !== 'PAID'
    ) {
      setProcessedCallback(true);
      setBusyStep(
        'Submitting Outgoing Payment & Running Independent Verification...'
      );
      fetch(`/api/orders/${data.order.id}/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': `cb_${data.order.id}_${authSessionId}`,
        },
        body: JSON.stringify({
          authSessionId,
          interactRef,
          decision: decision || 'APPROVE',
        }),
      })
        .then(async (r) => {
          const json = await r.json();
          setFeedback({
            tone: r.ok && json.verified ? 'success' : 'error',
            text: json.message || json.error || 'Payment processed',
          });
        })
        .then(() => loadData())
        .finally(() => setBusyStep(null));
    }
  }, [data, user, searchParams, processedCallback, loadData]);

  async function handleGenerateQuote() {
    if (!data) return;
    setBusyStep('Creating Open Payments Quote...');
    setFeedback(null);
    try {
      const res = await fetch(`/api/orders/${data.order.id}/quote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senderPaymentPointer: senderPointer }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          tone: 'error',
          text: json.error || 'Could not generate quote',
        });
      } else {
        setFeedback({
          tone: 'info',
          text: 'Quote locked. Review sender debit and authorize via GNAP.',
        });
      }
      await loadData();
    } finally {
      setBusyStep(null);
    }
  }

  async function handleAuthorizeWallet() {
    if (!data || !data.order.quotes[0]) return;
    setBusyStep('Initiating GNAP Wallet Authorization...');
    setFeedback(null);
    try {
      const res = await fetch(`/api/orders/${data.order.id}/authorize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quoteId: data.order.quotes[0].id }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          tone: 'error',
          text: json.error || 'Authorization failed',
        });
        return;
      }
      const redirectUri = json.authorizationSession?.redirectUri;
      if (redirectUri) {
        window.location.href = redirectUri;
      }
    } finally {
      setBusyStep(null);
    }
  }

  async function handleAttemptUnauthorizedPaid() {
    if (!data) return;
    const res = await fetch(`/api/orders/${data.order.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'PAID' }),
    });
    const json = await res.json();
    setSecurityTestResult(`HTTP ${res.status}: ${json.error || 'Blocked'}`);
  }

  async function handleRecheckVerification() {
    if (!data) return;
    setBusyStep('Querying Vendor Incoming Payment...');
    try {
      const res = await fetch(`/api/orders/${data.order.id}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      setFeedback({
        tone: json.verification?.verified ? 'success' : 'info',
        text: json.verification
          ? `${json.verification.outcome}: ${json.verification.message}`
          : json.error,
      });
      await loadData();
    } finally {
      setBusyStep(null);
    }
  }

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (!data) {
    return (
      <Card className="mx-auto max-w-md">
        <CardHeader>
          <CardTitle>Payment Request Not Found</CardTitle>
          <CardDescription>
            This QR code token is invalid or has expired.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link
            href="/student"
            className="text-sm font-semibold text-[#0b6e5c] hover:underline"
          >
            Return to Student Portal
          </Link>
        </CardContent>
      </Card>
    );
  }

  const order = data.order;
  const activeQuote = order.quotes[0];
  const latestAttempt = order.verificationAttempts[0];
  const isPaid = order.status === 'PAID';
  const currentStep = isPaid
    ? 4
    : order.status === 'AUTHORIZATION_REQUIRED' || activeQuote
    ? 2
    : 1;

  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-fade-up">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-semibold text-slate-500">
            ORDER {order.orderReference}
          </p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-950">
            {order.title}
          </h1>
          {order.description && (
            <p className="mt-0.5 text-xs text-slate-500">{order.description}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ExpiryCountdown
            expiresAt={order.expiresAt}
            isTerminal={isPaid || order.status === 'EXPIRED'}
          />
          <StatusBadge status={order.paymentMode} />
          <StatusBadge status={order.status} />
        </div>
      </div>

      {/* 4-Step Progress Stepper */}
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs sm:grid-cols-4">
        {[
          [1, 'Order Review'],
          [2, 'Quote Locked'],
          [3, 'GNAP Consent'],
          [4, 'Vendor Verified'],
        ].map(([num, label]) => {
          const stepNum = Number(num);
          const done = isPaid || stepNum < currentStep;
          const active = !isPaid && stepNum === currentStep;
          return (
            <div
              key={label}
              className={`flex items-center gap-2 rounded-lg px-2.5 py-2 ${
                done
                  ? 'bg-emerald-50 text-emerald-900'
                  : active
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-400'
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                  done
                    ? 'bg-[#0b6e5c] text-white'
                    : active
                    ? 'bg-white text-slate-900'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {done ? '✓' : num}
              </span>
              <span className="truncate font-medium">{String(label)}</span>
            </div>
          );
        })}
      </div>

      {busyStep && (
        <div className="flex items-center gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs font-medium text-sky-900">
          <RefreshCw className="h-4 w-4 animate-spin shrink-0" />
          <span>{busyStep}</span>
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.tone === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : feedback.tone === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-900'
              : 'border-slate-200 bg-white text-slate-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Merchant Identity & Amount Breakdown */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>{order.vendor.businessName}</CardTitle>
              <CardDescription className="flex items-center gap-1 mt-0.5">
                <MapPin className="h-3 w-3 text-slate-400" />
                {order.vendor.category} • {order.vendor.campusLocation}
              </CardDescription>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-[#0b6e5c]">
              <ShieldCheck className="h-3.5 w-3.5" />
              {order.vendor.settlementLabel}
            </span>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="min-w-0 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
            <p className="text-xs font-medium text-slate-500">
              Campus Price (ETB)
            </p>
            <p className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-slate-950">
              {formatMinorString(
                order.displayAmountMinor,
                order.displayCurrency,
                order.displayScale
              )}
            </p>
          </div>
          <div className="min-w-0 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
            <p className="text-xs font-medium text-slate-500">
              Open Payments Settlement Target
            </p>
            <p className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-[#0b6e5c]">
              {formatMinorString(
                order.settlementAmountMinor,
                order.settlementAssetCode,
                order.settlementAssetScale
              )}
            </p>
            <p className="mt-1 truncate font-mono text-[11px] text-slate-500">
              {order.vendor.wallets[0]?.walletAddress.paymentPointer}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* PAID Digital Receipt OR Checkout Controls */}
      {isPaid ? (
        <Card className="border-emerald-300 bg-emerald-50/40">
          <CardHeader className="border-emerald-200/80">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 text-emerald-900">
                <img
                  src="/jpay-mark.png"
                  alt="JPay Verify"
                  className="h-8 w-8 object-contain"
                />
                <div>
                  <CardTitle>JPay Verify — Digital Receipt</CardTitle>
                  <CardDescription className="text-emerald-800">
                    Vendor incoming payment independently verified on{' '}
                    {order.paidAt
                      ? new Date(order.paidAt).toLocaleString()
                      : 'record'}
                  </CardDescription>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.print()}
                className="no-print border-emerald-300 bg-white"
              >
                <Printer className="h-3.5 w-3.5" />
                Print Receipt
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="grid gap-3 rounded-xl border border-emerald-200 bg-white p-4 sm:grid-cols-2">
              <div>
                <p className="text-slate-500">Order Reference</p>
                <p className="font-mono font-semibold text-slate-900">
                  {order.orderReference}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Verified Settlement</p>
                <p className="font-semibold tabular-nums text-[#0b6e5c]">
                  {formatMinorString(
                    order.settlementAmountMinor,
                    order.settlementAssetCode,
                    order.settlementAssetScale
                  )}
                </p>
              </div>
            </div>
            {order.incomingPayments[0] && (
              <div className="rounded-xl border border-emerald-200 bg-white p-3.5 font-mono text-[11px] text-slate-700 break-all">
                <span className="block font-sans text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Open Payments Incoming Payment Resource
                </span>
                {order.incomingPayments[0].openPaymentsResourceId}
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-[#0b6e5c]" />
              Open Payments &amp; GNAP Checkout
            </CardTitle>
            <CardDescription>
              Order stays unpaid until the vendor Incoming Payment is verified
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!user ? (
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950 sm:flex-row sm:items-center">
                <div>
                  <p className="font-semibold">
                    Sign in as a Student to authorize this payment
                  </p>
                  <p className="text-amber-800">
                    Your student wallet pointer is linked to your account.
                  </p>
                </div>
                <Link
                  href="/login"
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#0b6e5c] px-4 py-2 font-semibold text-white hover:bg-[#09594b]"
                >
                  Sign in →
                </Link>
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Sender Wallet Payment Pointer
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      value={senderPointer}
                      onChange={(e) => setSenderPointer(e.target.value)}
                      className="min-w-0 w-full flex-1 rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-xs focus:border-[#0b6e5c] focus:outline-none"
                    />
                    <Button
                      onClick={handleGenerateQuote}
                      disabled={Boolean(busyStep) || order.status === 'EXPIRED'}
                      className="w-full sm:w-auto shrink-0"
                    >
                      1. Get Open Payments Quote
                    </Button>
                  </div>
                </div>

                {activeQuote && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-4 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        Locked Quote Summary
                      </span>
                      <StatusBadge status={activeQuote.status} />
                    </div>
                    <div className="grid gap-3 rounded-lg border border-slate-200 bg-white p-3.5 sm:grid-cols-3">
                      <div>
                        <p className="text-slate-500">Your Wallet Debits</p>
                        <p className="mt-0.5 text-base font-bold tabular-nums text-slate-950">
                          {formatMinorString(
                            activeQuote.debitAmountMinor,
                            activeQuote.debitAssetCode,
                            activeQuote.debitAssetScale
                          )}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Vendor Receives</p>
                        <p className="mt-0.5 text-base font-bold tabular-nums text-[#0b6e5c]">
                          {formatMinorString(
                            activeQuote.receiveAmountMinor,
                            activeQuote.receiveAssetCode,
                            activeQuote.receiveAssetScale
                          )}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Connector Fee / Rate</p>
                        <p className="mt-0.5 font-semibold text-slate-800">
                          {activeQuote.feeAmountMinor
                            ? formatMinorString(
                                activeQuote.feeAmountMinor,
                                activeQuote.debitAssetCode,
                                activeQuote.debitAssetScale
                              )
                            : 'Included'}{' '}
                          <span className="block text-[11px] font-normal text-slate-500">
                            {activeQuote.exchangeRateDisplay || 'ILP'}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
                      <Button
                        size="lg"
                        onClick={handleAuthorizeWallet}
                        disabled={
                          Boolean(busyStep) || order.status === 'EXPIRED'
                        }
                        className="w-full sm:w-auto"
                      >
                        2. Authorize via Wallet (GNAP)
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="lg"
                        onClick={handleRecheckVerification}
                        disabled={Boolean(busyStep)}
                        className="w-full sm:w-auto"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Re-check Verification
                      </Button>
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
                  <span className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <Lock className="h-3.5 w-3.5 text-slate-400" />
                    Students cannot mark an order PAID directly on the client.
                  </span>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={handleAttemptUnauthorizedPaid}
                  >
                    Test Unauthorized PAID Override
                  </Button>
                </div>
                {securityTestResult && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 font-mono text-xs text-rose-800">
                    {securityTestResult}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Verification Evidence & Timeline */}
      <Card>
        <CardHeader>
          <CardTitle>Independent Verification Evidence</CardTitle>
          <CardDescription>
            Server-side protocol checks persisted to PostgreSQL
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {latestAttempt && (
            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
              {[
                ['Vendor Match', latestAttempt.vendorMatched],
                ['Resource Match', latestAttempt.resourceMatched],
                ['Not Consumed', latestAttempt.notPreviouslyConsumed],
                ['Not Expired', latestAttempt.notExpired],
                ['Completed', latestAttempt.incomingCompleted],
              ].map(([label, ok]) => (
                <div
                  key={String(label)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 font-medium ${
                    ok
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-rose-200 bg-rose-50 text-rose-800'
                  }`}
                >
                  {ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>{String(label)}</span>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2">
            {order.verificationLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3 rounded-lg border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-mono font-semibold text-slate-900 break-words">
                    {log.step}
                  </span>
                  <p className="mt-0.5 text-slate-600 [overflow-wrap:anywhere]">{log.message}</p>
                </div>
                <span className="shrink-0 font-mono text-[10px] text-slate-400">
                  {new Date(log.createdAt).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
