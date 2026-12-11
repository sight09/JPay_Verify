'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ShieldCheck,
  KeyRound,
  Eye,
  EyeOff,
  GraduationCap,
  Store,
  Shield,
  Lock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginValues = z.infer<typeof loginSchema>;

const DEMO_ACCOUNTS = [
  {
    label: 'Student — Abebe Bikila',
    role: 'STUDENT',
    email: 'abebe.bikila@ju.edu.et',
    password: 'Student@Jimma2026!',
    redirect: '/student',
    icon: GraduationCap,
  },
  {
    label: 'Vendor — Campus Cafeteria',
    role: 'VENDOR',
    email: 'cafeteria@ju.edu.et',
    password: 'Vendor@Jimma2026!',
    redirect: '/vendor',
    icon: Store,
  },
  {
    label: 'Admin — Campus Treasury',
    role: 'ADMIN',
    email: 'admin@jimmapay.edu.et',
    password: 'Admin@Jimma2026!',
    redirect: '/admin',
    icon: Shield,
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  async function onSubmit(values: LoginValues, redirectTo?: string) {
    setServerError(null);
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      setServerError(data.error || 'Authentication failed');
      return;
    }

    const role = data.user?.role;
    const target =
      redirectTo ||
      (role === 'ADMIN'
        ? '/admin'
        : role === 'VENDOR'
        ? '/vendor'
        : '/student');
    router.push(target);
    router.refresh();
  }

  async function quickLogin(acc: (typeof DEMO_ACCOUNTS)[number]) {
    setValue('email', acc.email);
    setValue('password', acc.password);
    await onSubmit({ email: acc.email, password: acc.password }, acc.redirect);
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-8 py-4 lg:grid-cols-12 lg:items-start animate-fade-up">
      {/* Left Brand Authority Column */}
      <div className="min-w-0 space-y-6 rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-8 shadow-xs lg:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-5">
          <img
            src="/jpay-logo.png"
            alt="JPay Verify"
            className="h-11 w-auto object-contain"
          />
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#0b6e5c]">
            <ShieldCheck className="h-3 w-3" />
            Verified Rail
          </span>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Sign in to JPay Verify
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            Verify the Payment. Release with Confidence. Role-isolated access
            for Jimma University students, campus merchants, and administrators.
          </p>
        </div>

        <div className="space-y-3 pt-1 text-xs text-slate-600">
          <div className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 transition-colors hover:border-emerald-200 hover:bg-emerald-50/30">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[#0b6e5c] border border-emerald-200/70">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <p className="font-semibold text-slate-900">
                Zero Wallet PIN Storage
              </p>
              <p className="mt-0.5 leading-relaxed">
                Payment authorization uses scoped GNAP consent directly with
                your wallet provider.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 transition-colors hover:border-emerald-200 hover:bg-emerald-50/30">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[#0b6e5c] border border-emerald-200/70">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <p className="font-semibold text-slate-900">
                Independent Verification
              </p>
              <p className="mt-0.5 leading-relaxed">
                Orders never become PAID from client messages or phone
                screenshots.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Auth + Quick Judge Access */}
      <div className="min-w-0 space-y-5 lg:col-span-7">
        <Card>
          <CardHeader>
            <CardTitle>Sign in to your account</CardTitle>
            <CardDescription>
              Use your Jimma University or campus merchant credentials
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={handleSubmit((vals) => onSubmit(vals))}
              className="space-y-4"
            >
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Email Address
                </label>
                <input
                  type="email"
                  autoComplete="email"
                  {...register('email')}
                  placeholder="name@ju.edu.et"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0b6e5c] focus:outline-none focus:ring-2 focus:ring-[#0b6e5c]/15"
                />
                {errors.email && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    {...register('password')}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 pr-10 text-sm focus:border-[#0b6e5c] focus:outline-none focus:ring-2 focus:ring-[#0b6e5c]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.password.message}
                  </p>
                )}
              </div>

              {serverError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {serverError}
                </div>
              )}

              <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
                {isSubmitting ? 'Signing in...' : 'Sign in'}
              </Button>
            </form>

            <p className="text-center text-xs text-slate-500">
              New to JPay Verify?{' '}
              <Link href="/register" className="font-semibold text-[#0b6e5c] hover:underline">
                Create a Student or Vendor account
              </Link>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-slate-800">
              <KeyRound className="h-4 w-4 text-[#0b6e5c]" />
              <CardTitle className="text-sm">Demo Accounts (One-Click Judge Sign-In)</CardTitle>
            </div>
            <CardDescription>
              Pre-seeded Jimma University identities for testing each portal
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2.5 sm:grid-cols-3">
            {DEMO_ACCOUNTS.map((acc) => {
              const Icon = acc.icon;
              return (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => quickLogin(acc)}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left transition-all duration-150 hover:border-[#0b6e5c] hover:bg-emerald-50/40 hover:-translate-y-0.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <Icon className="h-4 w-4 text-[#0b6e5c]" />
                    <span className="font-mono text-[10px] font-semibold text-slate-500">
                      {acc.role}
                    </span>
                  </div>
                  <div className="mt-2.5">
                    <p className="text-xs font-semibold text-slate-900">
                      {acc.label.split(' — ')[1]}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[10px] text-slate-500">
                      {acc.email}
                    </p>
                  </div>
                </button>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
