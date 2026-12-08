'use client';

import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { cn } from '@/lib/utils';

export function ExpiryCountdown({
  expiresAt,
  isTerminal = false,
}: {
  expiresAt: string | Date;
  isTerminal?: boolean;
}) {
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    new Date(expiresAt).getTime() - Date.now()
  );

  useEffect(() => {
    if (isTerminal) return;
    const tick = () => {
      setRemainingMs(new Date(expiresAt).getTime() - Date.now());
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAt, isTerminal]);

  if (isTerminal) return null;

  if (remainingMs <= 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-[11px] font-medium text-rose-700">
        <Clock className="h-3 w-3" />
        Expired
      </span>
    );
  }

  const totalSecs = Math.floor(remainingMs / 1000);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  const urgent = totalSecs < 120;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums',
        urgent
          ? 'border-amber-300 bg-amber-50 text-amber-800'
          : 'border-slate-200 bg-slate-50 text-slate-600'
      )}
    >
      <Clock className="h-3 w-3" />
      {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')} left
    </span>
  );
}
