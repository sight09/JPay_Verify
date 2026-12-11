'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Home,
  QrCode,
  Store,
  LayoutDashboard,
  FlaskConical,
  LogOut,
  LogIn,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  UserPlus,
  ChevronRight,
  History,
} from 'lucide-react';
import { StatusBadge } from './ui/status-badge';
import { cn } from '@/lib/utils';

interface NavUser {
  id: string;
  fullName: string;
  email: string;
  role: 'STUDENT' | 'VENDOR' | 'ADMIN';
}

export function SidebarShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<NavUser | null>(null);
  const [paymentMode, setPaymentMode] = useState<string>('SIMULATION');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => setUser(d.user ?? null))
      .catch(() => {});

    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => {
        if (d.activePaymentMode) setPaymentMode(d.activePaymentMode);
      })
      .catch(() => {});
  }, [pathname]);

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setMobileOpen(false);
    router.push('/login');
    router.refresh();
  }

  const initials = user?.fullName
    ? user.fullName
        .split(' ')
        .slice(0, 2)
        .map((n) => n[0])
        .join('')
        .toUpperCase()
    : '';

  const historyHref =
    user?.role === 'VENDOR' ? '/vendor/history' : '/student/history';

  const navItems = [
    { href: '/', label: 'Home', icon: Home, exact: true },
    { href: '/student', label: 'Student Pay', icon: QrCode, exact: true },
    { href: '/vendor', label: 'Vendor POS', icon: Store, exact: true },
    { href: historyHref, label: 'History', icon: History, exact: false },
    { href: '/admin', label: 'Admin & Audit', icon: LayoutDashboard, exact: false },
    { href: '/demo', label: 'Demo Lab', icon: FlaskConical, exact: false },
  ];

  const mobileTabs = [
    { href: '/', label: 'Home', icon: Home, exact: true },
    { href: '/student', label: 'Pay', icon: QrCode, exact: true },
    { href: '/vendor', label: 'Vendor', icon: Store, exact: true },
    { href: historyHref, label: 'History', icon: History, exact: false },
    { href: '/demo', label: 'Demo', icon: FlaskConical, exact: false },
  ];

  const isActiveRoute = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname.startsWith(href);

  return (
    <div className="min-h-screen bg-[#f4f7f9] text-slate-900">
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-slate-200/90 bg-white transition-all duration-200 ease-out lg:flex',
          collapsed ? 'w-[78px]' : 'w-64'
        )}
      >
        <div
          className={cn(
            'flex h-16 items-center border-b border-slate-100 px-3',
            collapsed ? 'justify-center' : 'justify-between px-4'
          )}
        >
          <Link
            href="/"
            className="flex items-center gap-2 overflow-hidden transition-opacity hover:opacity-90"
            title="JPay Verify"
          >
            {collapsed ? (
              <img
                src="/jpay-mark.png"
                alt="JPay Verify"
                className="h-9 w-9 shrink-0 object-contain"
              />
            ) : (
              <img
                src="/jpay-logo.png"
                alt="JPay Verify"
                className="h-9 w-auto object-contain"
              />
            )}
          </Link>

          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center border-b border-slate-100 py-2">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {!collapsed && (
            <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Navigation
            </p>
          )}
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActiveRoute(item.href, item.exact);
            return (
              <Link
                key={item.href + item.label}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={cn(
                  'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium transition-all duration-150',
                  collapsed && 'justify-center px-0',
                  active
                    ? 'bg-emerald-50/90 text-[#0b6e5c] shadow-2xs ring-1 ring-emerald-200/80'
                    : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-950'
                )}
              >
                {active && !collapsed && (
                  <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#0b6e5c]" />
                )}
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0 transition-transform duration-150 group-hover:scale-105',
                    active
                      ? 'text-[#0b6e5c]'
                      : 'text-slate-400 group-hover:text-slate-700'
                  )}
                />
                {!collapsed && (
                  <>
                    <span className="flex-1 truncate">{item.label}</span>
                    {active && (
                      <ChevronRight className="h-3.5 w-3.5 text-[#0b6e5c]/70" />
                    )}
                  </>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-3 space-y-3">
          {!collapsed ? (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Payment Rail
                </span>
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              </div>
              <div className="mt-1.5">
                <StatusBadge status={paymentMode} />
              </div>
            </div>
          ) : (
            <div className="flex justify-center" title={`Mode: ${paymentMode}`}>
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
            </div>
          )}

          {user ? (
            <div
              className={cn(
                'flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2',
                collapsed && 'flex-col p-1.5'
              )}
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0b1220] text-[11px] font-bold text-white">
                {initials}
              </div>
              {!collapsed && (
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="truncate text-xs font-semibold text-slate-900">
                    {user.fullName}
                  </p>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#0b6e5c]">
                    {user.role}
                  </p>
                </div>
              )}
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className={cn('flex gap-2', collapsed && 'flex-col')}>
              <Link
                href="/login"
                title="Sign in"
                className={cn(
                  'flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50',
                  collapsed && 'px-0'
                )}
              >
                <LogIn className="h-3.5 w-3.5" />
                {!collapsed && <span>Sign in</span>}
              </Link>
              {!collapsed && (
                <Link
                  href="/register"
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0b6e5c] py-2 text-xs font-semibold text-white transition-colors hover:bg-[#09594b]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Join</span>
                </Link>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Mobile / Tablet Compact Top Bar */}
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-slate-200/90 bg-white/95 px-3 backdrop-blur-md lg:hidden">
        <Link href="/" className="flex items-center gap-2 min-w-0 shrink-0">
          <img
            src="/jpay-logo.png"
            alt="JPay Verify"
            className="h-7 w-auto object-contain"
          />
        </Link>
        <div className="flex items-center gap-1.5 min-w-0">
          <StatusBadge status={paymentMode} className="text-[10px] px-2 py-0.5" />
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="shrink-0 rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-2xl animate-fade-up">
            <div className="flex h-16 items-center justify-between border-b border-slate-100 px-4">
              <img
                src="/jpay-logo.png"
                alt="JPay Verify"
                className="h-8 w-auto object-contain"
              />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex-1 space-y-1 p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isActiveRoute(item.href, item.exact);
                return (
                  <Link
                    key={item.href + item.label}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium',
                      active
                        ? 'bg-emerald-50 text-[#0b6e5c]'
                        : 'text-slate-700 hover:bg-slate-100'
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="border-t border-slate-100 p-4 space-y-3">
              {user ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 py-2.5 text-sm font-semibold text-rose-700"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out ({user.fullName})
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-xl border border-slate-300 py-2 text-center text-sm font-semibold text-slate-800"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-xl bg-[#0b6e5c] py-2 text-center text-sm font-semibold text-white"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Wrapper (extra bottom padding on mobile for bottom nav) */}
      <div
        className={cn(
          'flex min-h-screen min-w-0 flex-col overflow-x-clip pb-20 lg:pb-0 transition-all duration-200 ease-out',
          collapsed ? 'lg:pl-[78px]' : 'lg:pl-64'
        )}
      >
        <main className="mx-auto w-full max-w-7xl min-w-0 flex-1 px-3.5 py-4 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>

        <footer className="hidden border-t border-slate-200/80 bg-white/80 py-5 lg:block">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-8 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <img
                src="/jpay-mark.png"
                alt="JPay Verify"
                className="h-5 w-5 object-contain"
              />
              <span>
                <strong className="text-slate-800">JPay Verify</strong> —
                Verify the Payment. Release with Confidence. (Jimma University)
              </span>
            </div>
            <span>
              Open Payments • GNAP (RFC 9635) • Rafiki • Interledger Protocol
            </span>
          </div>
        </footer>
      </div>

      {/* Mobile-First Native App Bottom Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur-md lg:hidden no-print"
      >
        {mobileTabs.map((tab) => {
          const Icon = tab.icon;
          const active = isActiveRoute(tab.href, tab.exact);
          return (
            <Link
              key={tab.href + tab.label}
              href={tab.href}
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold transition-colors',
                active ? 'text-[#0b6e5c]' : 'text-slate-500 hover:text-slate-900'
              )}
            >
              <div
                className={cn(
                  'flex h-7 w-10 items-center justify-center rounded-full transition-colors',
                  active && 'bg-emerald-50'
                )}
              >
                <Icon className="h-4 w-4" />
              </div>
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
