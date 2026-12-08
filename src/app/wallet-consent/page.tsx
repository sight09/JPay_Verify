'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Wallet,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { formatMinorString } from '@/lib/utils';

function WalletConsentInner() {
  const sp = useSearchParams();
  const wallet =
    sp.get('wallet') || '$cloud-nine-wallet-backend/accounts/gfranklin';
  const amount = sp.get('amount') || '0';
  const asset = sp.get('asset') || 'USD';
  const scale = Number(sp.get('scale') || '2');
  const callback = sp.get('callback') || '/student';
  const scenario = sp.get('scenario') || 'SUCCESS';
  const [submitting, setSubmitting] = useState<'APPROVE' | 'DECLINE' | null>(
    null
  );

  function handleDecision(decision: 'APPROVE' | 'DECLINE') {
    setSubmitting(decision);
    const target = new URL(callback, window.location.origin);
    target.searchParams.set(
      'interact_ref',
      decision === 'APPROVE' ? `sim_ref_${Date.now()}` : 'DECLINED'
    );
    target.searchParams.set('result', decision);
    window.location.href = target.toString();
  }

  return (
    <div className="mx-auto max-w-md py-6 animate-fade-up">
      <Card className="overflow-hidden border-slate-300 shadow-md">
        <div className="bg-[#0b1220] px-6 py-4 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10">
                <Wallet className="h-4 w-4 text-emerald-300" />
              </div>
              <div>
                <p className="text-sm font-semibold">Cloud Nine Wallet</p>
                <p className="text-[11px] text-slate-300">
                  GNAP Interactive Consent (RFC 9635)
                </p>
              </div>
            </div>
            <span className="rounded-full border border-amber-400/40 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200">
              SIMULATION
            </span>
          </div>
        </div>

        <CardHeader className="bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <img
              src="/jpay-mark.png"
              alt="JPay Verify"
              className="h-7 w-7 object-contain"
            />
            <div>
              <CardTitle>Authorize Outgoing Payment</CardTitle>
              <CardDescription>
                JPay Verify is requesting a single-use scoped grant
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 text-xs">
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <p className="leading-relaxed">
              <strong>Simulation Wallet Notice:</strong> In{' '}
              <code>REAL_TEST_INTEGRATION</code> mode, this step redirects to
              Rafiki&apos;s external Authorization Server. JPay Verify never
              asks for your wallet PIN.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
            <div className="flex items-baseline justify-between border-b border-slate-200 pb-3">
              <span className="text-slate-500">Maximum Debit Limit</span>
              <span className="text-2xl font-bold tracking-tight tabular-nums text-slate-950">
                {formatMinorString(amount, asset, scale)}
              </span>
            </div>

            <div>
              <p className="text-[11px] font-medium text-slate-500">
                Source Wallet Address
              </p>
              <p className="mt-0.5 font-mono text-[11px] font-semibold text-slate-900 break-all">
                {wallet}
              </p>
            </div>

            <div className="space-y-1.5 pt-1">
              <p className="text-[11px] font-medium text-slate-500">
                Granted Scopes
              </p>
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px] text-slate-700">
                <ShieldCheck className="h-3.5 w-3.5 text-[#0b6e5c]" />
                <span className="font-mono">
                  outgoing-payment: create, read (single quote lock)
                </span>
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px] text-slate-700">
                <Lock className="h-3.5 w-3.5 text-slate-500" />
                <span>Order stays unpaid until vendor verifies receipt</span>
              </div>
            </div>

            {scenario !== 'SUCCESS' && (
              <div className="rounded-md bg-amber-100/70 px-2.5 py-1 font-mono text-[10px] text-amber-900">
                Scenario: {scenario}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <Button
              variant="outline"
              size="lg"
              disabled={submitting !== null}
              onClick={() => handleDecision('DECLINE')}
              className="border-rose-300 text-rose-700 hover:bg-rose-50"
            >
              <XCircle className="h-4 w-4" />
              {submitting === 'DECLINE' ? 'Declining...' : 'Decline'}
            </Button>
            <Button
              size="lg"
              disabled={submitting !== null}
              onClick={() => handleDecision('APPROVE')}
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting === 'APPROVE' ? 'Authorizing...' : 'Approve Grant'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function WalletConsentPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-slate-500">
          Loading wallet consent screen...
        </div>
      }
    >
      <WalletConsentInner />
    </Suspense>
  );
}
