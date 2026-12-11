'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { GraduationCap, Store, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

const registerSchema = z.object({
  role: z.enum(['STUDENT', 'VENDOR']),
  fullName: z.string().min(2, 'Full name is required'),
  email: z.string().email('Valid email required'),
  password: z.string().min(8, 'Minimum 8 characters'),
  studentIdNumber: z.string().optional(),
  department: z.string().optional(),
  campus: z.string().optional(),
  businessName: z.string().optional(),
  category: z.string().optional(),
  campusLocation: z.string().optional(),
  walletPointer: z.string().optional(),
});

type RegisterValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: 'STUDENT',
      campus: 'Jimma University Main Campus',
    },
  });

  const role = watch('role');

  async function onSubmit(values: RegisterValues) {
    setServerError(null);
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      setServerError(data.error || 'Registration failed');
      return;
    }
    router.push(values.role === 'VENDOR' ? '/vendor' : '/student');
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-2xl py-4 animate-fade-up">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <img
              src="/jpay-mark.png"
              alt="JPay Verify"
              className="h-9 w-9 object-contain"
            />
            <div>
              <CardTitle>Create a JPay Verify Account</CardTitle>
              <CardDescription>
                Register as a Jimma University student or campus vendor.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-sm cursor-pointer transition-all ${
                  role === 'STUDENT'
                    ? 'border-[#0b6e5c] bg-emerald-50/60 ring-1 ring-[#0b6e5c]'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <input type="radio" value="STUDENT" {...register('role')} className="sr-only" />
                <GraduationCap className="h-5 w-5 text-[#0b6e5c]" />
                <div>
                  <span className="block font-semibold text-slate-900">Student</span>
                  <span className="text-[11px] text-slate-500">Scan &amp; pay campus vendors</span>
                </div>
              </label>

              <label
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-sm cursor-pointer transition-all ${
                  role === 'VENDOR'
                    ? 'border-[#0b6e5c] bg-emerald-50/60 ring-1 ring-[#0b6e5c]'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <input type="radio" value="VENDOR" {...register('role')} className="sr-only" />
                <Store className="h-5 w-5 text-[#0b6e5c]" />
                <div>
                  <span className="block font-semibold text-slate-900">Campus Vendor</span>
                  <span className="text-[11px] text-slate-500">Issue QR orders &amp; verify</span>
                </div>
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Full Name
                </label>
                <input
                  {...register('fullName')}
                  placeholder="Abebe Bikila"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0b6e5c] focus:outline-none"
                />
                {errors.fullName && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.fullName.message}
                  </p>
                )}
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Email Address
                </label>
                <input
                  type="email"
                  {...register('email')}
                  placeholder="student@ju.edu.et"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0b6e5c] focus:outline-none"
                />
                {errors.email && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.email.message}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Password (minimum 8 characters)
              </label>
              <input
                type="password"
                {...register('password')}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0b6e5c] focus:outline-none"
              />
              {errors.password && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.password.message}
                </p>
              )}
            </div>

            {role === 'STUDENT' ? (
              <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    JU Student ID
                  </label>
                  <input
                    {...register('studentIdNumber')}
                    placeholder="RU/1042/16"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    Department
                  </label>
                  <input
                    {...register('department')}
                    placeholder="Computer Science"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4 border-t border-slate-100 pt-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700">
                      Business Name
                    </label>
                    <input
                      {...register('businessName')}
                      placeholder="JiT Engineering Cafe"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700">
                      Campus Location
                    </label>
                    <input
                      {...register('campusLocation')}
                      placeholder="Engineering Block B"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    Open Payments Wallet Pointer (optional)
                  </label>
                  <input
                    {...register('walletPointer')}
                    placeholder="$happy-life-bank-backend/accounts/my-shop"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-xs"
                  />
                </div>
              </div>
            )}

            {serverError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {serverError}
              </div>
            )}

            <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
              <ShieldCheck className="h-4 w-4" />
              {isSubmitting ? 'Creating account...' : 'Create Account'}
            </Button>

            <p className="text-center text-xs text-slate-500">
              Already registered?{' '}
              <Link href="/login" className="font-semibold text-[#0b6e5c] hover:underline">
                Sign in
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
