import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { discoveryApi } from '@/api/discovery';
import { Card, ErrorState, PageHeader, Spinner } from '@/components/discovery/ui';
import { useI18n } from '@/i18n/I18nProvider';
import type { TranslationKey } from '@/i18n';

interface AuditEntry {
  id: string;
  actor: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details_json: string;
  created_at: string;
}

const ENTITY_TYPES = ['company', 'product', 'service', 'technology', 'investor', 'research_institution', 'patent', 'supplier', 'buyer'];

export function GovernancePage() {
  const { t } = useI18n();
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', entity_type: 'company', country: '', industry: '', source_url: '' });
  const [submitState, setSubmitState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await discoveryApi.audit();
      setEntries(response.entries);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load audit log');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = useCallback(async () => {
    setFormError(null);
    if (form.name.trim().length < 2) {
      setFormError('Name is required (min 2 chars)');
      return;
    }
    if (form.source_url && !/^https?:\/\//i.test(form.source_url)) {
      setFormError('Source URL must start with http:// or https://');
      return;
    }
    setSubmitState('saving');
    try {
      await discoveryApi.ingestEntity({
        name: form.name.trim(),
        entity_type: form.entity_type,
        country: form.country || undefined,
        industry: form.industry || undefined,
        source_url: form.source_url || undefined,
        source_name: form.source_url ? 'Manual entry' : undefined,
      });
      setSubmitState('saved');
      setForm({ name: '', entity_type: 'company', country: '', industry: '', source_url: '' });
      void load();
    } catch (err) {
      setSubmitState('error');
      setFormError(err instanceof Error ? err.message : 'Failed to register record');
    }
  }, [form, load]);

  return (
    <div>
      <PageHeader title={t('governance.title')} subtitle={t('governance.subtitle')} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="mb-4 font-semibold text-slate-100">{t('governance.ingestTitle')}</h3>
          <div className="space-y-3">
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder={t('governance.ingestName')}
              className="w-full rounded-lg border border-slate-600 bg-[#0a1220] px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={form.entity_type}
                onChange={(e) => setForm({ ...form, entity_type: e.target.value })}
                className="rounded-lg border border-slate-600 bg-[#0a1220] px-3 py-2 text-sm text-slate-200 focus:border-cyan-400 focus:outline-none"
              >
                {ENTITY_TYPES.map((type) => (
                  <option key={type} value={type}>{t(`search.type.${type}` as TranslationKey)}</option>
                ))}
              </select>
              <input
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
                placeholder={t('governance.ingestCountry')}
                className="rounded-lg border border-slate-600 bg-[#0a1220] px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <input
              value={form.industry}
              onChange={(e) => setForm({ ...form, industry: e.target.value })}
              placeholder={t('governance.ingestIndustry')}
              className="w-full rounded-lg border border-slate-600 bg-[#0a1220] px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <input
              value={form.source_url}
              onChange={(e) => setForm({ ...form, source_url: e.target.value })}
              placeholder={t('governance.ingestSourceUrl')}
              className="w-full rounded-lg border border-slate-600 bg-[#0a1220] px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            {formError && <p className="text-xs text-rose-300">{formError}</p>}
            <button
              onClick={() => void submit()}
              disabled={submitState === 'saving'}
              className="w-full rounded-lg bg-cyan-500 px-5 py-2 text-sm font-medium text-[#0a1220] transition hover:bg-cyan-400 disabled:opacity-40"
            >
              {t('governance.ingestSubmit')}
            </button>
            {submitState === 'saved' && (
              <p className="flex items-center gap-1.5 text-xs text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" /> {t('governance.ingestOk')}
              </p>
            )}
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="mb-4 font-semibold text-slate-100">{t('governance.auditLog')}</h3>
          {loading && <Spinner />}
          {error && <ErrorState message={error} onRetry={() => void load()} />}
          {!loading && !error && entries.length === 0 && (
            <p className="text-sm text-slate-400">{t('governance.noEntries')}</p>
          )}
          {!loading && !error && entries.length > 0 && (
            <ul className="max-h-[480px] space-y-2 overflow-y-auto pr-1">
              {entries.map((entry) => (
                <li key={entry.id} className="rounded-lg border border-slate-700/60 p-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-cyan-300">{entry.action}</span>
                    <span className="text-slate-500">{entry.created_at}</span>
                  </div>
                  <div className="mt-0.5 text-slate-400">
                    {entry.entity_type}{entry.entity_id ? ` · ${entry.entity_id}` : ''} · actor: {entry.actor}
                  </div>
                  <div className="mt-0.5 truncate text-slate-500">{entry.details_json}</div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
