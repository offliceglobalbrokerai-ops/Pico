import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Info, TriangleAlert } from 'lucide-react';
import { discoveryApi } from '@/api/discovery';
import type { BuyerSummaryDto, MatchExplanationDto, SupplierSummaryDto } from '@/api/types';
import { Card, ErrorState, PageHeader, ScoreBar, Spinner } from '@/components/discovery/ui';
import { useI18n } from '@/i18n/I18nProvider';

export function MatchesPage() {
  const { t, lang } = useI18n();
  const [buyers, setBuyers] = useState<BuyerSummaryDto[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierSummaryDto[]>([]);
  const [buyerId, setBuyerId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [explanation, setExplanation] = useState<MatchExplanationDto | null>(null);
  const [loadingLists, setLoadingLists] = useState(true);
  const [loadingExplain, setLoadingExplain] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  useEffect(() => {
    (async () => {
      try {
        const [buyerRes, supplierRes] = await Promise.all([
          discoveryApi.buyers(),
          discoveryApi.suppliers(),
        ]);
        setBuyers(buyerRes.buyers);
        setSuppliers(supplierRes.suppliers);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load lists');
      } finally {
        setLoadingLists(false);
      }
    })();
  }, []);

  const explain = useCallback(async () => {
    if (!buyerId || !supplierId) return;
    setLoadingExplain(true);
    setError(null);
    setSaveState('idle');
    try {
      const result = await discoveryApi.explainMatch(buyerId, supplierId);
      setExplanation(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to explain match');
    } finally {
      setLoadingExplain(false);
    }
  }, [buyerId, supplierId]);

  const save = useCallback(async () => {
    if (!buyerId || !supplierId) return;
    setSaveState('saving');
    try {
      await discoveryApi.saveMatch(buyerId, supplierId);
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  }, [buyerId, supplierId]);

  if (loadingLists) return <Spinner />;

  return (
    <div>
      <PageHeader title={t('matches.title')} subtitle={t('matches.subtitle')} />
      <Card className="mb-6 p-4">
        <div className="grid gap-3 md:grid-cols-3">
          <select
            value={buyerId}
            onChange={(e) => setBuyerId(e.target.value)}
            className="rounded-lg border border-slate-600 bg-[#0a1220] px-3 py-2 text-sm text-slate-200 focus:border-cyan-400 focus:outline-none"
          >
            <option value="">{t('matches.selectBuyer')}</option>
            {buyers.map((b) => (
              <option key={b.entity.id} value={b.entity.id}>{b.entity.name}</option>
            ))}
          </select>
          <select
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
            className="rounded-lg border border-slate-600 bg-[#0a1220] px-3 py-2 text-sm text-slate-200 focus:border-cyan-400 focus:outline-none"
          >
            <option value="">{t('matches.selectSupplier')}</option>
            {suppliers.map((s) => (
              <option key={s.entity.id} value={s.entity.id}>{s.entity.name}</option>
            ))}
          </select>
          <button
            onClick={() => void explain()}
            disabled={!buyerId || !supplierId || loadingExplain}
            className="rounded-lg bg-cyan-500 px-5 py-2 text-sm font-medium text-[#0a1220] transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {t('matches.explain')}
          </button>
        </div>
      </Card>

      {error && <ErrorState message={error} onRetry={() => void explain()} />}
      {loadingExplain && <Spinner />}

      {!loadingExplain && explanation && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="p-5 lg:col-span-1">
            <div className="text-xs uppercase tracking-wide text-slate-500">{t('matches.score')}</div>
            <div className="mt-2 text-4xl font-bold text-cyan-300">{explanation.total_score}<span className="text-lg text-slate-500">/100</span></div>
            <div className="mt-3"><ScoreBar score={explanation.total_score} /></div>
            <div className="mt-3 text-sm font-medium text-slate-200">
              {t(`matches.verdict.${explanation.verdict}` as const)}
            </div>
            <button
              onClick={() => void save()}
              disabled={saveState === 'saving' || saveState === 'saved' || explanation.verdict === 'insufficient_data'}
              className="mt-5 w-full rounded-lg border border-cyan-500/40 px-4 py-2 text-sm text-cyan-300 transition hover:bg-cyan-500/10 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t('matches.saveMatch')}
            </button>
            {saveState === 'saved' && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" /> {t('matches.savedOk')}
              </p>
            )}
            {saveState === 'error' && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-rose-300">
                <TriangleAlert className="h-3.5 w-3.5" /> {t('common.error')}
              </p>
            )}
            <p className="mt-4 flex items-start gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {lang === 'cs' ? explanation.disclaimer_cs : explanation.disclaimer}
            </p>
          </Card>

          <div className="space-y-4 lg:col-span-2">
            <Card className="p-5">
              <h3 className="mb-4 font-semibold text-slate-100">{t('matches.factors')}</h3>
              <div className="space-y-4">
                {explanation.factors.map((factor) => (
                  <div key={factor.factor}>
                    <div className="mb-1 flex items-center justify-between text-sm">
                      <span className="text-slate-200">{lang === 'cs' ? factor.factor_cs : factor.factor}</span>
                      <span className="text-slate-400">
                        {Math.round(factor.score * 100)}% · weight {Math.round(factor.weight * 100)}%
                      </span>
                    </div>
                    <ScoreBar score={factor.score * 100} />
                    <p className="mt-1 text-xs text-slate-500">{lang === 'cs' ? factor.detail_cs : factor.detail}</p>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5">
              <h3 className="mb-3 font-semibold text-slate-100">{t('matches.missingInfo')}</h3>
              {explanation.missing_information.length === 0 ? (
                <p className="text-sm text-slate-400">{t('matches.noMissing')}</p>
              ) : (
                <ul className="space-y-1.5">
                  {explanation.missing_information.map((item, index) => (
                    <li key={item} className="flex items-start gap-2 text-sm text-amber-200">
                      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                      {lang === 'cs' ? explanation.missing_information_cs[index] : item}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
