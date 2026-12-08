import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost' | 'subtle';
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', ...props }, ref) => {
    const variants: Record<string, string> = {
      primary:
        'bg-[#0b6e5c] text-white hover:bg-[#09594b] shadow-xs focus-visible:ring-[#0b6e5c] border border-transparent',
      secondary:
        'bg-[#0b1220] text-white hover:bg-slate-800 shadow-xs focus-visible:ring-slate-700 border border-transparent',
      outline:
        'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 hover:border-slate-400 shadow-2xs',
      subtle:
        'bg-slate-100 text-slate-800 hover:bg-slate-200 border border-transparent',
      danger:
        'bg-rose-600 text-white hover:bg-rose-700 shadow-xs focus-visible:ring-rose-500 border border-transparent',
      ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent',
    };

    const sizes: Record<string, string> = {
      xs: 'h-7 px-2.5 text-[11px] rounded-md',
      sm: 'h-8 px-3 text-xs rounded-lg',
      md: 'h-10 px-4 text-sm rounded-lg',
      lg: 'h-11 px-5 text-sm rounded-xl',
    };

    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center gap-2 font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer active:scale-[0.99]',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
