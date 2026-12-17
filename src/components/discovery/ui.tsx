import type { ReactNode } from 'react';
import { AlertTriangle, Info, ShieldCheck } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-xl border border-slate-700/60 bg-[#0e1a2f]/80 shadow-lg shadow-black/20 ${className}`}>
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-100">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const badgeStyles: Record<string, string> = {
  verified: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  unverified: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  pending_review: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  rejected: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  synthetic: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  neutral: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  accent: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
};

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: keyof typeof badgeStyles;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${badgeStyles[tone]}`}
    >
      {children}
    </span>
  );
}

export function VerificationBadge({ status, isSynthetic }: { status: string; isSynthetic: boolean }) {
  const { t } = useI18n();
  const label =
    status === 'verified'
      ? t('quality.verified')
      : status === 'pending_review'
        ? t('quality.pending_review')
        : status === 'rejected'
          ? t('quality.rejected')
          : t('quality.unverified');
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <Badge tone={(badgeStyles[status] ? status : 'neutral') as keyof typeof badgeStyles}>
        <ShieldCheck className="h-3 w-3" /> {label}
      </Badge>
      {isSynthetic && (
        <Badge tone="synthetic">
          <Info className="h-3 w-3" /> {t('quality.synthetic')}
        </Badge>
      )}
    </span>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-slate-400">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-600 border-t-cyan-400" />
      {label && <span className="text-sm">{label}</span>}
    </div>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
      <Info className="h-8 w-8 text-slate-500" />
      <p className="text-sm text-slate-400">{message}</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <AlertTriangle className="h-8 w-8 text-rose-400" />
      <p className="max-w-md text-sm text-slate-300">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="rounded-lg border border-cyan-500/40 px-4 py-1.5 text-sm text-cyan-300 transition hover:bg-cyan-500/10"
        >
          {t('common.retry')}
        </button>
      )}
    </div>
  );
}

export function ScoreBar({ score }: { score: number }) {
  const tone = score >= 70 ? 'bg-emerald-400' : score >= 45 ? 'bg-amber-400' : 'bg-rose-400';
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-700/60">
      <div className={`h-full rounded-full ${tone} transition-all`} style={{ width: `${Math.min(100, Math.max(0, score))}%` }} />
    </div>
  );
}
