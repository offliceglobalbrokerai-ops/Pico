import { useCallback, useEffect, useState } from 'react';
import { Search as SearchIcon } from 'lucide-react';
import { discoveryApi, type SearchResultDto } from '@/api/discovery';
import { Badge, Card, EmptyState, ErrorState, PageHeader, Spinner, VerificationBadge } from '@/components/discovery/ui';
import { useI18n } from '@/i18n/I18nProvider';
import type { TranslationKey } from '@/i18n';

const TYPE_KEYS: Array<{ id: string; key: TranslationKey }> = [
  { id: 'company', key: 'search.type.company' },
  { id: 'product', key: 'search.type.product' },
  { id: 'service', key: 'search.type.service' },
  { id: 'technology', key: 'search.type.technology' },
  { id: 'investor', key: 'search.type.investor' },
  { id: 'research_institution', key: 'search.type.research_institution' },
  { id: 'patent', key: 'search.type.patent' },
  { id: 'business_opportunity', key: 'search.type.business_opportunity' },
];

export function GlobalSearchPage({ onOpenDetail }: { onOpenDetail: (type: string, id: string) => void }) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [types, setTypes] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  const [results, setResults] = useState<SearchResultDto[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  const runSearch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await discoveryApi.search({
        q: query || undefined,
        types: types.length ? types : undefined,
        verification_status: status || undefined,
        limit: 100,
      });
      setResults(response.results);
      setTotal(response.total);
      setSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed');
    } finally {
      setLoading(false);
    }
  }, [query, types, status]);

  useEffect(() => {
    void runSearch();
    // initial load
  }, [runSearch]);

  const toggleType = (id: string) => {
    setTypes((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div>
      <PageHeader title={t('nav.search')} subtitle={t('app.subtitle')} />
      <Card className="mb-6 p-4">
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void runSearch()}
              placeholder={t('search.placeholder')}
              className="w-full rounded-lg border border-slate-600 bg-[#0a1220] py-2 pl-9 pr-3 text-sm text-slate-200 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-lg border border-slate-600 bg-[#0a1220] px-3 py-2 text-sm text-slate-200 focus:border-cyan-400 focus:outline-none"
          >
            <option value="">{t('common.status')}: {t('common.all')}</option>
            <option value="verified">{t('quality.verified')}</option>
            <option value="unverified">{t('quality.unverified')}</option>
            <option value="pending_review">{t('quality.pending_review')}</option>
          </select>
          <button
            onClick={() => void runSearch()}
            className="rounded-lg bg-cyan-500 px-5 py-2 text-sm font-medium text-[#0a1220] transition hover:bg-cyan-400"
          >
            {t('search.button')}
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {TYPE_KEYS.map(({ id, key }) => (
            <button
              key={id}
              onClick={() => toggleType(id)}
              className={`rounded-full border px-3 py-1 text-xs transition ${
                types.includes(id)
                  ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-300'
                  : 'border-slate-600 text-slate-400 hover:border-slate-400'
              }`}
            >
              {t(key)}
            </button>
          ))}
        </div>
      </Card>

      {loading && <Spinner label={t('search.loading')} />}
      {error && <ErrorState message={error} onRetry={() => void runSearch()} />}
      {!loading && !error && searched && results.length === 0 && (
        <EmptyState message={t('search.noResults')} />
      )}
      {!loading && !error && results.length > 0 && (
        <>
          <div className="mb-3 text-sm text-slate-400">
            {t('search.results')}: {total}
          </div>
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-700/60 text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">{t('common.name')}</th>
                  <th className="px-4 py-3">{t('common.type')}</th>
                  <th className="px-4 py-3">{t('common.country')}</th>
                  <th className="px-4 py-3">{t('common.industry')}</th>
                  <th className="px-4 py-3">{t('quality.sources')}</th>
                  <th className="px-4 py-3">{t('common.status')}</th>
                </tr>
              </thead>
              <tbody>
                {results.map(({ entity, evidence_count, data_quality }) => (
                  <tr
                    key={entity.id}
                    onClick={() => onOpenDetail(entity.entity_type, entity.id)}
                    className="cursor-pointer border-b border-slate-700/40 transition last:border-0 hover:bg-slate-700/20"
                  >
                    <td className="px-4 py-3 font-medium text-slate-100">{entity.name}</td>
                    <td className="px-4 py-3 text-slate-400">{t(`search.type.${entity.entity_type}` as TranslationKey)}</td>
                    <td className="px-4 py-3 text-slate-300">{entity.country ?? '—'}</td>
                    <td className="px-4 py-3 text-slate-300">{entity.industry ?? '—'}</td>
                    <td className="px-4 py-3">
                      <Badge tone={evidence_count > 0 ? 'accent' : 'neutral'}>
                        {evidence_count} {t('quality.sources').toLowerCase()}
                      </Badge>
                      {data_quality.is_synthetic && <Badge tone="synthetic">{t('quality.synthetic')}</Badge>}
                    </td>
                    <td className="px-4 py-3">
                      <VerificationBadge status={entity.verification_status} isSynthetic={entity.is_synthetic === 1} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </div>
  );
}
