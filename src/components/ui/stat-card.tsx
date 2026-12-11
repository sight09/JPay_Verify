import * as React from 'react';
import { cn } from '@/lib/utils';

export function StatCard({
  label,
  value,
  subtext,
  icon,
  tone = 'default',
}: {
  label: string;
  value: React.ReactNode;
  subtext?: string;
  icon?: React.ReactNode;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'info';
}) {
  const valueTone: Record<string, string> = {
    default: 'text-slate-950',
    success: 'text-emerald-700',
    warning: 'text-amber-700',
    danger: 'text-rose-700',
    info: 'text-sky-700',
  };

  return (
    <div className="min-w-0 rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-slate-300">
      <div className="flex items-start justify-between gap-2.5">
        <div className="space-y-1 min-w-0">
          <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">{label}</p>
          <div className={cn('text-lg sm:text-2xl font-bold tracking-tight tabular-nums break-words', valueTone[tone])}>
            {value}
          </div>
        </div>
        {icon && (
          <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600">
            {icon}
          </div>
        )}
      </div>
      {subtext && (
        <p className="mt-2 text-[11px] text-slate-500 leading-snug">{subtext}</p>
      )}
    </div>
  );
}
