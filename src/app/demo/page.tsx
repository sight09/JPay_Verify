'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  FlaskConical,
  Play,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ShieldCheck,
  BookOpen,
  Calculator,
  HeartHandshake,
  Cpu,
  RefreshCw,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  PipelineNode,
  ProtocolPipeline,
} from '@/components/ui/protocol-pipeline';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatMinorString } from '@/lib/utils';

const SCENARIOS = [
  {
    id: 'SUCCESS',
    title: '1. Successful Payment',
    expected: 'PAID',
    summary: 'Full Open Payments flow + independent vendor verification passes.',
  },
  {
    id: 'DECLINED',
    title: '2. Student Declines Consent',
    expected: 'DECLINED',
    summary: 'Student rejects GNAP consent; order stays unpaid.',
  },
  {
    id: 'EXPIRED_QUOTE',
    title: '3. Expired Quote',
    expected: 'EXPIRED',
    summary: 'Quote validity window elapsed before authorization.',
  },
  {
    id: 'DUPLICATE_SUBMISSION',
    title: '4. Duplicate Payment Submission',
    expected: 'One accepted',
    summary: 'Idempotency key & atomic lock prevent double charge.',
  },
  {
    id: 'NETWORK_INTERRUPTION',
    title: '5. Network Interruption',
    expected: 'NOT_CONFIRMED',
    summary: 'Resource server unreachable; never defaults to PAID.',
  },
  {
    id: 'WRONG_VENDOR',
    title: '6. Wrong Vendor Wallet',
    expected: 'FAILED',
    summary: 'Incoming payment wallet does not match order merchant.',
  },
  {
    id: 'WRONG_AMOUNT',
    title: '7. Incorrect Amount',
    expected: 'FAILED',
    summary: 'Settled amount differs from expected order amount.',
  },
  {
    id: 'PARTIAL',
    title: '8. Partial Payment',
    expected: 'PARTIAL',
    summary: 'Only 50% received on incoming payment; goods held.',
  },
  {
    id: 'PENDING_DELAYED',
    title: '9. Delayed Incoming Payment',
    expected: 'PAYMENT_PENDING',
    summary: 'Outgoing sent, vendor incoming payment not yet completed.',
  },
  {
    id: 'FAILED',
    title: '10. ILP Settlement Failure',
    expected: 'FAILED',
    summary: 'Outgoing payment fails on sender FSP.',
  },
] as const;

interface ScenarioResult {
  scenario: string;
  simulated: boolean;
  notice: string;
  order: {
    id: string;
    orderReference: string;
    status: string;
    displayAmountMinor: string;
    displayCurrency: string;
    displayScale: number;
    settlementAmountMinor: string;
    settlementAssetCode: string;
    settlementAssetScale: number;
    vendor: { businessName: string };
    verificationAttempts: Array<{
      outcome: string;
      vendorMatched: boolean;
      resourceMatched: boolean;
      notPreviouslyConsumed: boolean;
      notExpired: boolean;
      incomingCompleted: boolean;
      observedAmountMinor: string;
      expectedAmountMinor: string;
    }>;
  };
  timeline: Array<{
    stage: string;
    status: 'PASS' | 'FAIL' | 'INFO' | 'WARN';
    detail: string;
    timestamp: string;
  }>;
}

export default function DemoCenterPage() {
  const [selectedScenario, setSelectedScenario] = useState<string>('SUCCESS');
  const [amountDecimal, setAmountDecimal] = useState('95.00');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<ScenarioResult | null>(null);
  const [health, setHealth] = useState<{
    activePaymentMode?: string;
    database?: { healthy: boolean; message: string };
  } | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => {});
  }, []);

  const pipelineNodes: PipelineNode[] = useMemo(() => {
    if (running) {
      return [
        { label: 'Student', sublabel: 'QR Scanned', state: 'pass' },
        { label: 'Quote', sublabel: 'Locked', state: 'pass' },
        { label: 'GNAP Consent', sublabel: 'Executing...', state: 'active' },
        { label: 'Outgoing', sublabel: 'Pending', state: 'idle' },
        { label: 'Incoming', sublabel: 'Pending', state: 'idle' },
        { label: 'Verification', sublabel: 'Gate', state: 'idle' },
        { label: 'Vendor Order', sublabel: 'Waiting', state: 'idle' },
      ];
    }
    if (!result) {
      return [
        { label: 'Student', sublabel: 'Wallet Ready', state: 'idle' },
        { label: 'Quote', sublabel: 'OP Quote', state: 'idle' },
        { label: 'GNAP Consent', sublabel: 'RFC 9635', state: 'idle' },
        { label: 'Outgoing', sublabel: 'Sender FSP', state: 'idle' },
        { label: 'Incoming', sublabel: 'Vendor FSP', state: 'idle' },
        { label: 'Verification', sublabel: '9-Point Gate', state: 'idle' },
        { label: 'Vendor Order', sublabel: 'Final State', state: 'idle' },
      ];
    }

    const st = result.order.status;
    if (st === 'PAID') {
      return [
        { label: 'Student', sublabel: 'Authenticated', state: 'pass' },
        { label: 'Quote', sublabel: 'Locked', state: 'pass' },
        { label: 'GNAP Consent', sublabel: 'Approved', state: 'pass' },
        { label: 'Outgoing', sublabel: 'Submitted', state: 'pass' },
        { label: 'Incoming', sublabel: 'Completed', state: 'pass' },
        { label: 'Verification', sublabel: '9/9 Passed', state: 'pass' },
        { label: 'Vendor Order', sublabel: 'PAID', state: 'pass' },
      ];
    }
    if (st === 'DECLINED') {
      return [
        { label: 'Student', sublabel: 'Authenticated', state: 'pass' },
        { label: 'Quote', sublabel: 'Locked', state: 'pass' },
        { label: 'GNAP Consent', sublabel: 'Declined', state: 'fail' },
        { label: 'Outgoing', sublabel: 'Not Sent', state: 'idle' },
        { label: 'Incoming', sublabel: 'Unpaid', state: 'idle' },
        { label: 'Verification', sublabel: 'Blocked', state: 'fail' },
        { label: 'Vendor Order', sublabel: 'DECLINED', state: 'fail' },
      ];
    }
    if (st === 'EXPIRED') {
      return [
        { label: 'Student', sublabel: 'Authenticated', state: 'pass' },
        { label: 'Quote', sublabel: 'Expired', state: 'fail' },
        { label: 'GNAP Consent', sublabel: 'Blocked', state: 'idle' },
        { label: 'Outgoing', sublabel: 'Blocked', state: 'idle' },
        { label: 'Incoming', sublabel: 'Unpaid', state: 'idle' },
        { label: 'Verification', sublabel: 'Expired', state: 'fail' },
        { label: 'Vendor Order', sublabel: 'EXPIRED', state: 'warn' },
      ];
    }
    if (st === 'NOT_CONFIRMED' || st === 'PAYMENT_PENDING' || st === 'PARTIAL') {
      return [
        { label: 'Student', sublabel: 'Authenticated', state: 'pass' },
        { label: 'Quote', sublabel: 'Locked', state: 'pass' },
        { label: 'GNAP Consent', sublabel: 'Approved', state: 'pass' },
        { label: 'Outgoing', sublabel: 'Submitted', state: 'pass' },
        { label: 'Incoming', sublabel: st, state: 'warn' },
        { label: 'Verification', sublabel: 'Held Safely', state: 'warn' },
        { label: 'Vendor Order', sublabel: st, state: 'warn' },
      ];
    }
    return [
      { label: 'Student', sublabel: 'Authenticated', state: 'pass' },
      { label: 'Quote', sublabel: 'Locked', state: 'pass' },
      { label: 'GNAP Consent', sublabel: 'Approved', state: 'pass' },
      { label: 'Outgoing', sublabel: 'Processed', state: 'warn' },
      { label: 'Incoming', sublabel: 'Mismatch/Fail', state: 'fail' },
      { label: 'Verification', sublabel: 'Rejected', state: 'fail' },
      { label: 'Vendor Order', sublabel: st, state: 'fail' },
    ];
  }, [result, running]);

  async function runScenario(scenarioId: string) {
    setSelectedScenario(scenarioId);
    setRunning(true);
    try {
      const res = await fetch('/api/demo/run-scenario', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenario: scenarioId,
          amountDecimal,
          title: 'Campus Cafeteria Demo Order',
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setResult(json);
      }
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-8 animate-fade-up">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0b1220] text-emerald-300">
            <FlaskConical className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
              Judge Demo Lab &amp; Protocol Flight Recorder
            </h1>
            <p className="text-xs text-slate-500 sm:text-sm">
              Execute all 10 Open Payments &amp; Verification scenarios against
              PostgreSQL
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={health?.activePaymentMode || 'SIMULATION'} />
          <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
            DB: {health?.database?.healthy ? 'PostgreSQL Connected' : 'Checking...'}
          </span>
        </div>
      </div>

      {/* Live Pipeline Visualization */}
      <Card>
        <CardHeader>
          <CardTitle>Open Payments &amp; Independent Verification Pipeline</CardTitle>
          <CardDescription>
            Every stage updates from real backend execution — goods only
            release at Node 07 if Node 06 passes
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProtocolPipeline nodes={pipelineNodes} />
        </CardContent>
      </Card>

      {/* Scenario Runner */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Scenario Selector (All 10 Required Tests)</CardTitle>
            <CardDescription>
              Runs using Simulation Adapter (clearly labeled; never claims live
              Interledger settlement)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <label className="text-xs font-medium text-slate-700">
                Test Order Amount (ETB)
              </label>
              <input
                value={amountDecimal}
                onChange={(e) => setAmountDecimal(e.target.value)}
                className="w-24 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-right text-xs font-semibold tabular-nums focus:border-[#0b6e5c] focus:outline-none"
              />
            </div>

            <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
              {SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  disabled={running}
                  onClick={() => runScenario(sc.id)}
                  className={`flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl border p-3 text-left transition-all cursor-pointer ${
                    selectedScenario === sc.id
                      ? 'border-[#0b6e5c] bg-emerald-50/50 ring-1 ring-[#0b6e5c]/30'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0 sm:pr-2">
                    <p className="text-xs font-semibold text-slate-900">
                      {sc.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {sc.summary}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center justify-between sm:justify-end gap-2">
                    <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                      {sc.expected}
                    </span>
                    <Play className="h-3.5 w-3.5 text-[#0b6e5c]" />
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Live Execution &amp; Verification Evidence</CardTitle>
                <CardDescription>
                  {result
                    ? `${result.order.orderReference} • ${result.order.vendor.businessName}`
                    : 'Click any scenario on the left to execute end-to-end'}
                </CardDescription>
              </div>
              {result && <StatusBadge status={result.order.status} />}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {running && (
              <div className="flex items-center gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs font-medium text-sky-900">
                <RefreshCw className="h-4 w-4 animate-spin" />
                Executing scenario against PostgreSQL &amp; Verification Engine...
              </div>
            )}

            {!result && !running && (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-10 text-center text-xs text-slate-500">
                Select any scenario (for example,{' '}
                <strong>1. Successful Payment</strong> or{' '}
                <strong>6. Wrong Vendor Wallet</strong>) to inspect the
                step-by-step protocol sequence and 9-point verification evidence.
              </div>
            )}

            {result && (
              <>
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11px] text-amber-950">
                  <strong>Mode Notice:</strong> {result.notice}
                </div>

                <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <p className="text-slate-500">Order Reference</p>
                    <p className="mt-0.5 font-mono font-semibold text-slate-900">
                      {result.order.orderReference}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <p className="text-slate-500">Campus Display</p>
                    <p className="mt-0.5 font-bold tabular-nums text-slate-950">
                      {formatMinorString(
                        result.order.displayAmountMinor,
                        result.order.displayCurrency,
                        result.order.displayScale
                      )}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <p className="text-slate-500">Test Settlement</p>
                    <p className="mt-0.5 font-bold tabular-nums text-[#0b6e5c]">
                      {formatMinorString(
                        result.order.settlementAmountMinor,
                        result.order.settlementAssetCode,
                        result.order.settlementAssetScale
                      )}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Protocol Event Timeline
                  </h4>
                  {result.timeline.map((step, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-xs"
                    >
                      {step.status === 'PASS' ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0b6e5c]" />
                      ) : step.status === 'FAIL' ? (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                      ) : step.status === 'WARN' ? (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      ) : (
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">
                          {step.stage}
                        </p>
                        <p className="mt-0.5 text-slate-600 [overflow-wrap:anywhere]">
                          {step.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {result.order.verificationAttempts[0] && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Verification Attempt Checks (
                      {result.order.verificationAttempts[0].outcome})
                    </h4>
                    <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
                      {[
                        [
                          'Vendor Match',
                          result.order.verificationAttempts[0].vendorMatched,
                        ],
                        [
                          'Resource Match',
                          result.order.verificationAttempts[0].resourceMatched,
                        ],
                        [
                          'Not Consumed',
                          result.order.verificationAttempts[0]
                            .notPreviouslyConsumed,
                        ],
                        [
                          'Not Expired',
                          result.order.verificationAttempts[0].notExpired,
                        ],
                        [
                          'Completed',
                          result.order.verificationAttempts[0]
                            .incomingCompleted,
                        ],
                      ].map(([lbl, pass]) => (
                        <div
                          key={String(lbl)}
                          className={`rounded-lg border px-2.5 py-2 text-center font-semibold ${
                            pass
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-rose-200 bg-rose-50 text-rose-800'
                          }`}
                        >
                          {String(lbl)}: {pass ? 'PASS' : 'FAIL'}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Interdisciplinary Hackathon Architecture */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-950">
            Interdisciplinary Hackathon Architecture
          </h2>
          <p className="text-xs text-slate-500">
            Built across technical, financial, human-factors, and campus
            adoption perspectives
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Cpu,
              title: 'Computer Science',
              desc: 'Open Payments lifecycle, GNAP RFC 9635 consent, atomic PostgreSQL verification engine, HMAC webhooks, and RBAC.',
            },
            {
              icon: Calculator,
              title: 'Accounting & Finance',
              desc: 'Exact minor-unit BigInt arithmetic, immutable audit trail, fee/rate transparency, and CSV ledger reconciliation.',
            },
            {
              icon: HeartHandshake,
              title: 'Healthcare / UX & Trust',
              desc: 'Low-cognitive-load checkout for busy campus queues, unmistakable unconfirmed warnings, and zero PIN collection.',
            },
            {
              icon: BookOpen,
              title: 'Community Adoption',
              desc: 'Tailored for Jimma University cafeterias, stationery kiosks, and print centers — adaptable across Ethiopian campuses.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title}>
                <CardContent className="space-y-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#0b6e5c]">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-600">
                    {item.desc}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
