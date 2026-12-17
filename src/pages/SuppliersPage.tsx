import { useCallback, useEffect, useState } from 'react';
import { discoveryApi } from '@/api/discovery';
import type { SupplierSummaryDto } from '@/api/types';
import { Badge, Card, EmptyState, ErrorState, PageHeader, Spinner, VerificationBadge } from '@/components/discovery/ui';
import { useI18n } from '@/i18n/I18nProvider';

export function SuppliersPage({ onOpenDetail }: { onOpenDetail: (type: string, id: string) => void }) {
  const { t } = useI18n();
  const [suppliers, setSuppliers] = useState<SupplierSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [country, setCountry] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await discoveryApi.suppliers({ q: query || undefined, country: country || undefined });
      setSuppliers(response.suppliers);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load suppliers');
    } finally {
      setLoading(false);
    }
  }, [query, country]);

  useEffect(() => {
    void load();
  }, [load]);

  const countries = [...new Set(suppliers.map((s) => s.entity.country).filter(Boolean))] as string[];

  return (
    <div>
      <PageHeader title={t('suppliers.title')} subtitle={t('suppliers.subtitle')} />
      <Card className="mb-6 p-4">
        <div className="flex flex-col gap-3 md:flex-row">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('search.placeholder')}
            className="flex-1 rounded-lg border border-slate-600 bg-[#0a1220] px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="rounded-lg border border-slate-600 bg-[#0a1220] px-3 py-2 text-sm text-slate-200 focus:border-cyan-400 focus:outline-none"
          >
            <option value="">{t('common.country')}: {t('common.all')}</option>
            {countries.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </Card>

      {loading && <Spinner />}
      {error && <ErrorState message={error} onRetry={() => void load()} />}
      {!loading && !error && suppliers.length === 0 && <EmptyState message={t('search.noResults')} />}
      {!loading && !error && suppliers.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {suppliers.map(({ entity, capability_count, top_categories, evidence_count }) => (
            <Card
              key={entity.id}
              className="cursor-pointer p-4 transition hover:border-cyan-400/50"
              // click opens detail
            >
              <div onClick={() => onOpenDetail('supplier', entity.id)}>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-slate-100">{entity.name}</h3>
                  <VerificationBadge status={entity.verification_status} isSynthetic={entity.is_synthetic === 1} />
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {entity.country ?? '—'} · {entity.industry ?? '—'}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {top_categories.map((cat) => (
                    <Badge key={cat} tone="accent">{cat}</Badge>
                  ))}
                </div>
                <div className="mt-3 flex items-center gap-3 text-xs text-slate-400">
                  <span>{t('suppliers.capabilities')}: {capability_count}</span>
                  <span>{t('quality.sources')}: {evidence_count}</span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
