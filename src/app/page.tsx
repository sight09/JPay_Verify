'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  QrCode,
  Store,
  Lock,
  ArrowRight,
  CheckCircle2,
  XCircle,
  FlaskConical,
  Layers,
  MapPin,
  FileCheck2,
  Sparkles,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const PROTOCOL_STAGES = [
  {
    step: '01',
    title: 'Incoming Payment Lock',
    desc: 'Vendor creates an order and initializes an Open Payments Incoming Payment on the merchant resource server before any QR code is issued.',
    endpoint: 'POST /incoming-payments',
    guarantee: 'Binds orderReference + exact settlement asset & scale',
  },
  {
    step: '02',
    title: 'Dynamic QR & Quote',
    desc: 'Student scans the QR on mobile, inspects verified campus merchant details, and locks sender debit and receiver amounts via Quote.',
    endpoint: 'POST /quotes (method: "ilp")',
    guarantee: 'Zero invented fees or exchange rates',
  },
  {
    step: '03',
    title: 'GNAP Scoped Consent',
    desc: 'Authorization redirects to the student wallet provider via RFC 9635 GNAP. JPay Verify never asks for or stores wallet PINs.',
    endpoint: 'POST /grant -> interact.redirect',
    guarantee: 'Single-order scoped outgoing-payment token',
  },
  {
    step: '04',
    title: '9-Point Verification Gate',
    desc: 'Server independently fetches the vendor Incoming Payment, checks exact minor units and atomic lock, then transitions to PAID.',
    endpoint: 'GET /incoming-payments/{id}',
    guarantee: 'Atomic consumedByOrderId lock prevents reuse',
  },
];

const CAMPUS_VENDORS = [
  {
    name: 'Jimma Campus Main Cafeteria',
    location: 'Main Campus Student Center, Counter 2',
    category: 'Food & Dining',
  },
  {
    name: 'Abba Jifar Stationery & Books',
    location: 'JiT Engineering Block B',
    category: 'Academic Supplies',
  },
  {
    name: 'JU Copy & Print Hub',
    location: 'Central Library Annex, Room 14',
    category: 'Printing & Binding',
  },
  {
    name: 'Kitfo & Juice Campus Mini-Market',
    location: 'Dormitory Zone, Kiosk 5',
    category: 'Mini-Market',
  },
];

export default function HomePage() {
  const [gateView, setGateView] = useState<'VERIFIED' | 'SCREENSHOT'>('VERIFIED');
  const [activeStage, setActiveStage] = useState(0);

  return (
    <div className="space-y-12">
      {/* Editorial Fintech Hero */}
      <section className="animate-fade-up relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-7 shadow-xs sm:p-10">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="space-y-6 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-3">
              <img
                src="/jpay-logo.png"
                alt="JPay Verify"
                className="h-11 w-auto object-contain"
              />
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/90 px-3 py-1 text-[11px] font-semibold text-[#0b6e5c]">
                <Sparkles className="h-3 w-3" />
                Jimma University • Open Payments Rail
              </span>
            </div>

            <div className="space-y-3">
              <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-5xl sm:leading-[1.08]">
                Verify the Payment.{' '}
                <span className="text-[#0b6e5c]">Release with Confidence.</span>
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-slate-600">
                Campus vendors should never rely on student-side phone
                screenshots or unverified success screens. <strong>JPay Verify</strong>{' '}
                pairs dynamic QR checkout with an independent server-side Open
                Payments verifier so an order{' '}
                <strong className="font-semibold text-slate-900">
                  only becomes PAID
                </strong>{' '}
                when vendor-side settlement is confirmed.
              </p>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/demo"
                className="inline-flex items-center gap-2 rounded-xl bg-[#0b6e5c] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-all duration-150 hover:bg-[#09594b] hover:-translate-y-0.5 active:translate-y-0"
              >
                <FlaskConical className="h-4 w-4" />
                Launch Judge Demo Lab
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/vendor"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-all duration-150 hover:bg-slate-50 hover:-translate-y-0.5"
              >
                <Store className="h-4 w-4 text-slate-600" />
                Vendor Console
              </Link>
              <Link
                href="/student"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-all duration-150 hover:bg-slate-50 hover:-translate-y-0.5"
              >
                <QrCode className="h-4 w-4 text-slate-600" />
                Student Scanner
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-[#0b6e5c]" />
                BigInt minor-unit ledger
              </span>
              <span className="flex items-center gap-1.5">
                <FileCheck2 className="h-3.5 w-3.5 text-[#0b6e5c]" />
                HMAC-SHA256 webhooks
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#0b6e5c]" />
                Atomic single-consumption lock
              </span>
            </div>
          </div>

          {/* Interactive Verification Gate Simulator */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/90 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Interactive Gate Preview
                  </p>
                  <p className="font-mono text-xs font-semibold text-slate-900">
                    JPV-20261208 • 95.00 ETB
                  </p>
                </div>
                <div className="flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setGateView('VERIFIED')}
                    className={cn(
                      'rounded-md px-2.5 py-1 transition-colors cursor-pointer',
                      gateView === 'VERIFIED'
                        ? 'bg-[#0b6e5c] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    )}
                  >
                    Vendor Proof
                  </button>
                  <button
                    type="button"
                    onClick={() => setGateView('SCREENSHOT')}
                    className={cn(
                      'rounded-md px-2.5 py-1 transition-colors cursor-pointer',
                      gateView === 'SCREENSHOT'
                        ? 'bg-rose-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    )}
                  >
                    Fake Override
                  </button>
                </div>
              </div>

              {gateView === 'SCREENSHOT' ? (
                <div
                  key="screenshot"
                  className="animate-fade-up rounded-xl border border-rose-200 bg-white p-4 space-y-3"
                >
                  <div className="flex items-start gap-2.5">
                    <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          Screenshot / Direct Client PATCH
                        </span>
                        <span className="rounded bg-rose-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-700">
                          403 FORBIDDEN
                        </span>
                      </div>
                      <p className="text-slate-600 leading-relaxed">
                        Attempted direct status update to{' '}
                        <code className="text-rose-700">PAID</code> without
                        vendor-side confirmation. Blocked by server RBAC and
                        written to AuditLog.
                      </p>
                    </div>
                  </div>
                  <div className="rounded-lg bg-rose-50/70 px-3 py-2 font-mono text-[10px] text-rose-900">
                    HOLD GOODS • Order remains AWAITING_PAYMENT
                  </div>
                </div>
              ) : (
                <div
                  key="verified"
                  className="animate-fade-up rounded-xl border border-emerald-300 bg-white p-4 space-y-3 shadow-2xs"
                >
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#0b6e5c] animate-flow-pulse" />
                    <div className="space-y-1 text-xs w-full">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900">
                          Vendor Incoming Payment Verified
                        </span>
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                          VERIFIED PAID
                        </span>
                      </div>
                      <p className="text-slate-600">
                        All 9 independent Open Payments checks passed atomically.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px] text-emerald-900">
                    <span className="rounded-md bg-emerald-50 px-2 py-1.5">✓ Vendor Wallet Match</span>
                    <span className="rounded-md bg-emerald-50 px-2 py-1.5">✓ Exact Minor Units</span>
                    <span className="rounded-md bg-emerald-50 px-2 py-1.5">✓ Asset &amp; Scale Match</span>
                    <span className="rounded-md bg-emerald-50 px-2 py-1.5">✓ Single Consumption</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 4-Stage Open Payments Architecture */}
      <section className="animate-fade-up-delay-1 space-y-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0b6e5c]">
              Interactive Protocol Explorer
            </p>
            <h2 className="text-xl font-bold tracking-tight text-slate-950">
              Four-Stage Open Payments Architecture
            </h2>
          </div>
          <Link
            href="/demo"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0b6e5c] hover:underline"
          >
            Simulate all 10 failure &amp; success scenarios
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PROTOCOL_STAGES.map((item, idx) => {
            const active = activeStage === idx;
            return (
              <button
                key={item.step}
                type="button"
                onClick={() => setActiveStage(idx)}
                className={cn(
                  'group text-left rounded-xl border p-5 transition-all duration-200 cursor-pointer',
                  active
                    ? 'border-[#0b6e5c] bg-white shadow-sm ring-1 ring-[#0b6e5c]/30 -translate-y-0.5'
                    : 'border-slate-200/90 bg-white hover:border-slate-300 hover:-translate-y-0.5'
                )}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={cn(
                      'inline-flex h-7 w-7 items-center justify-center rounded-lg font-mono text-xs font-bold transition-colors',
                      active
                        ? 'bg-[#0b6e5c] text-white'
                        : 'bg-slate-900 text-white group-hover:bg-[#0b6e5c]'
                    )}
                  >
                    {item.step}
                  </span>
                  <span className="h-px flex-1 ml-3 bg-slate-200" />
                </div>
                <h3 className="mt-3 text-sm font-semibold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {item.desc}
                </p>
                <div className="mt-3 rounded-lg bg-slate-50 px-2.5 py-1.5 font-mono text-[10px] text-slate-600">
                  {item.endpoint}
                </div>
              </button>
            );
          })}
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-950 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#0b6e5c]" />
            <span>
              <strong>Stage {PROTOCOL_STAGES[activeStage].step} Guarantee:</strong>{' '}
              {PROTOCOL_STAGES[activeStage].guarantee}
            </span>
          </div>
          <span className="hidden font-mono text-[11px] text-[#0b6e5c] sm:inline">
            {PROTOCOL_STAGES[activeStage].endpoint}
          </span>
        </div>
      </section>

      {/* Role Portals & Campus Directory */}
      <section className="animate-fade-up-delay-2 grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-950">
              Dedicated Role Portals
            </h2>
            <p className="text-xs text-slate-500">
              Tailored workflows for every participant in the campus economy
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              {
                href: '/student',
                icon: QrCode,
                title: 'Student Portal',
                desc: 'Camera QR scanning, quote transparency, GNAP consent, and verifiable digital receipts.',
              },
              {
                href: '/vendor',
                icon: Store,
                title: 'Vendor POS Console',
                desc: 'Generate QR orders, monitor live payment arrivals, reconcile ledgers, and export CSVs.',
              },
              {
                href: '/admin',
                icon: Lock,
                title: 'Admin & Compliance',
                desc: 'Merchant approvals, status analytics, blocked override alerts, webhooks, and health.',
              },
              {
                href: '/demo',
                icon: Layers,
                title: 'Judge Demo Lab',
                desc: 'Execute 10 live scenarios end-to-end with real PostgreSQL verification evidence.',
              },
            ].map((portal) => {
              const Icon = portal.icon;
              return (
                <Link key={portal.href} href={portal.href} className="group">
                  <Card className="h-full transition-all duration-200 group-hover:border-[#0b6e5c] group-hover:shadow-sm group-hover:-translate-y-0.5">
                    <CardContent className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#0b6e5c] transition-colors group-hover:bg-emerald-50">
                          <Icon className="h-4.5 w-4.5" />
                        </div>
                        <ArrowRight className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-1 group-hover:text-[#0b6e5c]" />
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        {portal.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-slate-600">
                        {portal.desc}
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-950">
              Jimma University Merchants
            </h2>
            <p className="text-xs text-slate-500">
              Seeded campus vendors connected via Open Payments wallets
            </p>
          </div>
          <Card>
            <CardContent className="divide-y divide-slate-100 p-0">
              {CAMPUS_VENDORS.map((v) => (
                <div
                  key={v.name}
                  className="flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-slate-50/80"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {v.name}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                      <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                      <span className="truncate">{v.location}</span>
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                    {v.category}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
