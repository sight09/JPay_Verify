import { CheckCircle2, AlertTriangle, XCircle, Circle } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PipelineNode {
  label: string;
  sublabel?: string;
  state: 'idle' | 'active' | 'pass' | 'warn' | 'fail';
}

export function ProtocolPipeline({ nodes }: { nodes: PipelineNode[] }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-7">
      {nodes.map((node, i) => {
        const toneMap = {
          idle: 'border-slate-200 bg-slate-50/70 text-slate-600',
          active: 'border-sky-300 bg-sky-50 text-sky-900 ring-1 ring-sky-200',
          pass: 'border-emerald-300 bg-emerald-50/80 text-emerald-900',
          warn: 'border-amber-300 bg-amber-50 text-amber-900',
          fail: 'border-rose-300 bg-rose-50 text-rose-900',
        }[node.state];

        return (
          <div
            key={node.label}
            className={cn(
              'relative flex flex-col justify-between rounded-xl border p-3 transition-colors',
              toneMap
            )}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="font-mono text-[10px] font-semibold opacity-70">
                0{i + 1}
              </span>
              {node.state === 'pass' ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
              ) : node.state === 'warn' ? (
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
              ) : node.state === 'fail' ? (
                <XCircle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
              ) : (
                <Circle
                  className={cn(
                    'h-3 w-3 shrink-0',
                    node.state === 'active'
                      ? 'fill-sky-500 text-sky-500 animate-pulse'
                      : 'text-slate-300'
                  )}
                />
              )}
            </div>
            <div className="mt-2">
              <p className="text-xs font-semibold leading-tight">{node.label}</p>
              {node.sublabel && (
                <p className="mt-0.5 text-[10px] opacity-80 truncate">
                  {node.sublabel}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
