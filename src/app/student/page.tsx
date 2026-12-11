'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  QrCode,
  Camera,
  CameraOff,
  ArrowRight,
  Wallet,
  CheckCircle2,
  Clock,
  History,
  Receipt,
  Sparkles,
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
import { formatMinorString } from '@/lib/utils';

interface StudentOrder {
  id: string;
  orderReference: string;
  title: string;
  displayAmountMinor: string;
  displayCurrency: string;
  displayScale: number;
  status: string;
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
        [
          'AWAITING_PAYMENT',
          'AUTHORIZATION_REQUIRED',
          'PAYMENT_PENDING',
          'PROCESSING',
        ].includes(o.status)
      ) {
        pendingCount += 1;
      }
    }
    return { paidCount, paidEtbMinor: paidEtb.toString(), pendingCount };
  }, [data]);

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
            {
              fps: 10,
              qrbox: (viewfinderWidth) => {
                const edge = Math.min(220, Math.max(150, Math.floor(viewfinderWidth * 0.7)));
                return { width: edge, height: edge };
              },
            },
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
          <CardTitle>Student Wallet Access Required</CardTitle>
          <CardDescription>{error}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Link
            href="/login"
            className="rounded-xl bg-[#0b6e5c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#09594b]"
          >
            Sign in as Student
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

  return (
    <div className="mx-auto max-w-5xl space-y-6 animate-fade-up">
      {/* Mobile-First Wallet Hero Card */}
      <div className="overflow-hidden rounded-2xl border border-emerald-800/20 bg-gradient-to-br from-[#0a2e6e] via-[#0b4f6c] to-[#0b6e5c] p-4 text-white shadow-sm sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-xs">
                <Sparkles className="h-3 w-3 text-emerald-300" />
                {data.student.profile?.studentIdNumber || 'JU STUDENT'}
              </span>
              <span className="text-xs text-white/85 break-words">
                {data.student.profile?.department}
              </span>
            </div>
            <h1 className="text-xl font-bold tracking-tight sm:text-3xl break-words">
              {data.student.fullName}
            </h1>
            <p className="text-xs text-white/80">
              {data.student.profile?.campus}
            </p>
          </div>

          <div className="rounded-xl bg-white/10 p-3.5 sm:p-4 backdrop-blur-xs sm:min-w-[220px]">
            <p className="text-[11px] font-medium text-white/75">
              Verified Campus Spend
            </p>
            <p className="mt-1 text-xl sm:text-2xl font-bold tracking-tight tabular-nums">
              {formatMinorString(stats.paidEtbMinor, 'ETB', 2)}
            </p>
            <div className="mt-2 flex items-center gap-3 text-[11px] text-white/80">
              <span className="flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                {stats.paidCount} paid
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-amber-300" />
                {stats.pendingCount} pending
              </span>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 border-t border-white/15 pt-4 sm:mt-5 sm:flex-row sm:items-center sm:justify-between">
          {data.student.profile?.defaultWallet ? (
            <div className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-xl bg-black/20 px-3 py-2 text-xs">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <Wallet className="h-4 w-4 shrink-0 text-emerald-300" />
                <span className="font-mono truncate">
                  {data.student.profile.defaultWallet.paymentPointer}
                </span>
              </div>
              <CopyButton
                value={data.student.profile.defaultWallet.paymentPointer}
                label="Copy"
                className="shrink-0 border-white/20 bg-white/10 text-white hover:bg-white/20"
              />
            </div>
          ) : (
            <div />
          )}

          {/* Dedicated History & Receipts Action Button */}
          <Link
            href="/student/history"
            className="inline-flex w-full sm:w-auto shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-slate-900 shadow-xs transition-all hover:bg-emerald-50 active:scale-[0.99]"
          >
            <History className="h-4 w-4 text-[#0b6e5c]" />
            <span>History &amp; Receipts</span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-700">
              {data.orders.length}
            </span>
          </Link>
        </div>
      </div>

      {/* Main Action Grid: QR Scanner + Open Campus Orders */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <QrCode className="h-4 w-4 text-[#0b6e5c]" />
              Scan &amp; Pay Campus Merchant
            </CardTitle>
            <CardDescription>
              Use your phone camera to scan a vendor QR or paste a checkout link
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button
              type="button"
              size="lg"
              variant={scannerActive ? 'danger' : 'primary'}
              onClick={toggleCameraScanner}
              className="w-full"
            >
              {scannerActive ? (
                <>
                  <CameraOff className="h-4 w-4" /> Stop Camera Scanner
                </>
              ) : (
                <>
                  <Camera className="h-4 w-4" /> Tap to Scan Vendor QR Code
                </>
              )}
            </Button>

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
                Or Paste Payment Link / Token
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="https://.../pay/... or token"
                  className="min-w-0 w-full flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0b6e5c] focus:outline-none"
                />
                <Button type="submit" variant="secondary" size="md" className="w-full sm:w-auto shrink-0">
                  Pay
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="min-w-0 lg:col-span-6">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <CardTitle>Ready to Pay Now</CardTitle>
                <CardDescription>
                  Live open QR requests from approved campus vendors
                </CardDescription>
              </div>
              <Link
                href="/student/history"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Receipt className="h-3.5 w-3.5 text-[#0b6e5c]" />
                My Receipts
              </Link>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {data.openRequests.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={<QrCode className="h-5 w-5" />}
                  title="No open campus orders right now"
                  description="Create an order in Vendor POS or scan a QR code to test checkout."
                />
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[340px] overflow-y-auto">
                {data.openRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-col gap-2.5 px-4 py-3.5 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between sm:px-5"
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
                    <div className="flex items-center justify-between gap-3 sm:shrink-0">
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
                          className="inline-flex items-center gap-1 rounded-xl bg-[#0b6e5c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#09594b]"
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
    </div>
  );
}
