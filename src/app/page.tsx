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
  MapPin,
  Wallet,
  Sparkles,
  Smartphone,
  History,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const CAMPUS_VENDORS = [
  {
    name: 'Jimma Campus Main Cafeteria',
    location: 'Main Campus Student Center, Counter 2',
    category: 'Food & Dining',
    sampleItem: 'Beyaynetu Lunch • 95.00 ETB',
  },
  {
    name: 'Abba Jifar Stationery & Books',
    location: 'JiT Engineering Block B',
    category: 'Academic Supplies',
    sampleItem: 'Lab Notebook • 120.00 ETB',
  },
  {
    name: 'JU Copy & Print Hub',
    location: 'Central Library Annex, Room 14',
    category: 'Printing & Binding',
    sampleItem: 'Handout Bind • 75.00 ETB',
  },
  {
    name: 'Kitfo & Juice Campus Mini-Market',
    location: 'Dormitory Zone, Kiosk 5',
    category: 'Mini-Market',
    sampleItem: 'Juice & Water • 65.00 ETB',
  },
];

export default function HomePage() {
  const [phoneTab, setPhoneTab] = useState<'VERIFIED' | 'BLOCKED'>('VERIFIED');
  const [etbInput, setEtbInput] = useState('95');

  const parsedEtb = Number(etbInput);
  const safeEtb = Number.isFinite(parsedEtb) && parsedEtb > 0 ? parsedEtb : 0;
  // Illustrative display estimator matching SystemConfig default rate (1 ETB = 0.008 test USD)
  const estUsd = (Math.ceil(safeEtb * 100 * 8 / 1000) / 100).toFixed(2);

  return (
    <div className="space-y-10 animate-fade-up">
      {/* Finance App Hero Section */}
      <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-10">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          {/* Left Value Proposition + Mobile-First Quick Launch */}
          <div className="space-y-6 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-3">
              <img
                src="/jpay-logo.png"
                alt="JPay Verify"
                className="h-10 w-auto object-contain sm:h-11"
              />
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-[#0b6e5c]">
                <Sparkles className="h-3 w-3" />
                Jimma University Campus Finance
              </span>
            </div>

            <div className="space-y-3">
              <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-5xl sm:leading-[1.06]">
                Pay by QR.{' '}
                <span className="text-[#0b6e5c]">Verify Before Release.</span>
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
                <strong>JPay Verify</strong> eliminates fake payment screenshots
                at campus cafeterias, bookstores, and print hubs. Every order
                stays locked until the vendor&apos;s Open Payments Incoming
                Payment is independently verified.
              </p>
            </div>

            {/* Primary App Entry Buttons */}
            <div className="grid gap-3 sm:grid-cols-3">
              <Link
                href="/student"
                className="group flex items-center justify-between rounded-2xl bg-[#0b6e5c] p-4 text-white shadow-xs transition-all hover:bg-[#09594b] hover:-translate-y-0.5"
              >
                <div>
                  <QrCode className="h-5 w-5 text-emerald-200" />
                  <p className="mt-2.5 text-sm font-bold">Student Pay</p>
                  <p className="text-[11px] text-emerald-100/90">
                    Scan &amp; authorize
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>

              <Link
                href="/vendor"
                className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-slate-900 transition-all hover:border-[#0b6e5c] hover:bg-white hover:-translate-y-0.5"
              >
                <div>
                  <Store className="h-5 w-5 text-[#0a2e6e]" />
                  <p className="mt-2.5 text-sm font-bold">Vendor POS</p>
                  <p className="text-[11px] text-slate-500">
                    Create QR &amp; verify
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-[#0b6e5c]" />
              </Link>

              <Link
                href="/demo"
                className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-slate-900 transition-all hover:border-[#0b6e5c] hover:bg-white hover:-translate-y-0.5"
              >
                <div>
                  <FlaskConical className="h-5 w-5 text-[#0b6e5c]" />
                  <p className="mt-2.5 text-sm font-bold">Judge Lab</p>
                  <p className="text-[11px] text-slate-500">
                    10 live scenarios
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-[#0b6e5c]" />
              </Link>
            </div>

            {/* Interactive ETB -> Settlement Estimator */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white border border-slate-200 text-[#0b6e5c]">
                    <Wallet className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      Live Campus Quote Estimator
                    </p>
                    <p className="text-[11px] text-slate-500">
                      ETB campus display → Open Payments test-net settlement
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center rounded-xl border border-slate-300 bg-white px-3 py-1.5">
                    <input
                      type="number"
                      min="1"
                      value={etbInput}
                      onChange={(e) => setEtbInput(e.target.value)}
                      aria-label="Campus amount in ETB"
                      className="w-16 text-sm font-bold tabular-nums text-slate-950 focus:outline-none"
                    />
                    <span className="text-xs font-semibold text-slate-500">
                      ETB
                    </span>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-bold tabular-nums text-[#0b6e5c]">
                    {estUsd} USD
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Sleek Finance App Mobile Preview Card */}
          <div className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-sm rounded-[2rem] border-4 border-slate-900 bg-[#f6f8fa] p-4 shadow-xl">
              <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-slate-300" />

              {/* Phone App Header */}
              <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 shadow-2xs border border-slate-200/80">
                <div className="flex items-center gap-2">
                  <img
                    src="/jpay-mark.png"
                    alt="JPay"
                    className="h-6 w-6 object-contain"
                  />
                  <span className="text-xs font-bold text-slate-900">
                    JPay Verify App
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0b6e5c]">
                  <Smartphone className="h-3 w-3" /> Mobile Ready
                </span>
              </div>

              {/* Interactive Toggle Inside Phone */}
              <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setPhoneTab('VERIFIED')}
                  className={cn(
                    'rounded-lg py-1.5 transition-colors cursor-pointer',
                    phoneTab === 'VERIFIED'
                      ? 'bg-[#0b6e5c] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  Verified Proof
                </button>
                <button
                  type="button"
                  onClick={() => setPhoneTab('BLOCKED')}
                  className={cn(
                    'rounded-lg py-1.5 transition-colors cursor-pointer',
                    phoneTab === 'BLOCKED'
                      ? 'bg-rose-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  Fake Screenshot
                </button>
              </div>

              {/* Phone Screen Body */}
              {phoneTab === 'VERIFIED' ? (
                <div
                  key="phone-verified"
                  className="animate-fade-up mt-3 space-y-3 rounded-2xl border border-emerald-200 bg-white p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-slate-500">
                      Main Cafeteria
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                      <CheckCircle2 className="h-3 w-3" /> VERIFIED PAID
                    </span>
                  </div>
                  <div>
                    <p className="text-2xl font-bold tabular-nums text-slate-950">
                      {safeEtb.toFixed(2)} ETB
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Settlement: {estUsd} USD • GNAP Scoped
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono text-emerald-900">
                    <div className="rounded-lg bg-emerald-50 px-2 py-1.5">
                      ✓ Wallet Match
                    </div>
                    <div className="rounded-lg bg-emerald-50 px-2 py-1.5">
                      ✓ Exact Amount
                    </div>
                    <div className="rounded-lg bg-emerald-50 px-2 py-1.5">
                      ✓ Not Reused
                    </div>
                    <div className="rounded-lg bg-emerald-50 px-2 py-1.5">
                      ✓ Completed
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0b6e5c] py-2 text-center text-xs font-semibold text-white">
                    Safe to Release Meal
                  </div>
                </div>
              ) : (
                <div
                  key="phone-blocked"
                  className="animate-fade-up mt-3 space-y-3 rounded-2xl border border-rose-200 bg-white p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-slate-500">
                      Client Override Attempt
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 border border-rose-200">
                      <XCircle className="h-3 w-3" /> 403 BLOCKED
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Student showed a screenshot or attempted direct status edit.
                    Vendor Incoming Payment is still <code>completed: false</code>.
                  </p>
                  <div className="rounded-xl bg-rose-600 py-2 text-center text-xs font-semibold text-white">
                    HOLD GOODS — Unverified
                  </div>
                </div>
              )}

              {/* Phone App Mini Footer */}
              <div className="mt-3 flex items-center justify-between px-2 text-[10px] text-slate-500">
                <span className="flex items-center gap-1">
                  <Lock className="h-3 w-3 text-[#0b6e5c]" /> Zero PINs Stored
                </span>
                <Link
                  href="/student/history"
                  className="flex items-center gap-1 font-semibold text-[#0b6e5c] hover:underline"
                >
                  <History className="h-3 w-3" /> Receipts
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Clean 3-Step Campus Finance Experience */}
      <section className="grid gap-4 sm:grid-cols-3">
        {[
          {
            num: '01',
            title: 'Vendor Issues Dynamic QR',
            desc: 'Creates an Open Payments Incoming Payment bound to a unique JPV reference and expiry countdown.',
            href: '/vendor',
            cta: 'Open Vendor POS →',
          },
          {
            num: '02',
            title: 'Student Authorizes via GNAP',
            desc: 'Scans the QR on mobile, reviews transparent fees, and approves scoped consent on their wallet.',
            href: '/student',
            cta: 'Open Student Pay →',
          },
          {
            num: '03',
            title: 'Independent Verification Gate',
            desc: 'Server confirms the vendor received exact funds before unlocking the receipt and vendor revenue.',
            href: '/demo',
            cta: 'Test in Judge Lab →',
          },
        ].map((step) => (
          <Card
            key={step.num}
            className="transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0b6e5c]/60"
          >
            <CardContent className="flex h-full flex-col justify-between space-y-4">
              <div className="space-y-2">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#0b1220] font-mono text-xs font-bold text-white">
                  {step.num}
                </span>
                <h2 className="text-sm font-bold text-slate-950">
                  {step.title}
                </h2>
                <p className="text-xs leading-relaxed text-slate-600">
                  {step.desc}
                </p>
              </div>
              <Link
                href={step.href}
                className="text-xs font-semibold text-[#0b6e5c] hover:underline"
              >
                {step.cta}
              </Link>
            </CardContent>
          </Card>
        ))}
      </section>

      {/* Jimma University Campus Merchants */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-950">
              Jimma University Verified Merchants
            </h2>
            <p className="text-xs text-slate-500">
              Pre-configured campus vendors ready for live two-device QR
              demonstration
            </p>
          </div>
          <Link
            href="/login"
            className="text-xs font-semibold text-[#0b6e5c] hover:underline"
          >
            Judge Quick Sign-In →
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {CAMPUS_VENDORS.map((v) => (
            <Card
              key={v.name}
              className="transition-all duration-150 hover:border-slate-300"
            >
              <CardContent className="space-y-2">
                <span className="inline-block rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700">
                  {v.category}
                </span>
                <h3 className="text-sm font-semibold text-slate-900">
                  {v.name}
                </h3>
                <p className="flex items-center gap-1 text-[11px] text-slate-500">
                  <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                  <span className="truncate">{v.location}</span>
                </p>
                <p className="pt-1 font-mono text-[11px] font-medium text-[#0b6e5c]">
                  {v.sampleItem}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
