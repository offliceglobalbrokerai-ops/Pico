import { useCallback, useEffect, useState } from 'react';
import { discoveryApi } from '@/api/discovery';
import type { PatentDto, ResearchProjectDto } from '@/api/types';
import { Badge, Card, EmptyState, ErrorState, PageHeader, Spinner } from '@/components/discovery/ui';
import { useI18n } from '@/i18n/I18nProvider';
import type { EntityDto } from '@/api/discovery';

export function ResearchPage({ onOpenDetail }: { onOpenDetail: (type: string, id: string) => void }) {
  const { t } = useI18n();
  const [projects, setProjects] = useState<ResearchProjectDto[]>([]);
  const [patents, setPatents] = useState<PatentDto[]>([]);
  const [institutions, setInstitutions] = useState<EntityDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await discoveryApi.research();
      setProjects(response.projects);
      setPatents(response.patents);
      setInstitutions(response.institutions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load research data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <div>
      <PageHeader title={t('research.title')} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="mb-4 font-semibold text-slate-100">{t('research.projects')}</h3>
          {projects.length === 0 ? (
            <EmptyState message={t('research.noProjects')} />
          ) : (
            <ul className="space-y-3">
              {projects.map((project) => (
                <li key={project.id} className="rounded-lg border border-slate-700/60 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium text-slate-100">{project.title}</span>
                    <Badge tone="accent">{project.field}</Badge>
                  </div>
                  <button
                    onClick={() => onOpenDetail('research_institution', project.institution_entity_id)}
                    className="mt-1 text-xs text-cyan-300 hover:underline"
                  >
                    {project.institution_name}
                  </button>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                    <span>{t('research.years')}: {project.start_year ?? '?'}–{project.end_year ?? '?'}</span>
                    {project.funding && <span>{t('research.funding')}: {project.funding}</span>}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">{t('quality.sources')}: {project.evidence_id}</div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <h3 className="mb-4 font-semibold text-slate-100">{t('research.patents')}</h3>
          {patents.length === 0 ? (
            <EmptyState message={t('research.noPatents')} />
          ) : (
            <ul className="space-y-3">
              {patents.map((patent) => (
                <li key={patent.id} className="rounded-lg border border-slate-700/60 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium text-slate-100">{patent.title}</span>
                    <Badge tone="neutral">{patent.patent_number}</Badge>
                  </div>
                  <button
                    onClick={() => onOpenDetail('company', patent.holder_entity_id)}
                    className="mt-1 text-xs text-cyan-300 hover:underline"
                  >
                    {patent.holder_name}
                  </button>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                    <span>{t('research.category')}: {patent.technology_category}</span>
                    <span>{patent.filing_year ?? '—'}</span>
                    {patent.jurisdiction && <span>{t('research.jurisdiction')}: {patent.jurisdiction}</span>}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">{t('quality.sources')}: {patent.evidence_id}</div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mt-6 p-5">
        <h3 className="mb-4 font-semibold text-slate-100">{t('research.institutions')}</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {institutions.map((inst) => (
            <button
              key={inst.id}
              onClick={() => onOpenDetail('research_institution', inst.id)}
              className="rounded-lg border border-slate-700/60 p-3 text-left transition hover:border-cyan-400/50"
            >
              <div className="font-medium text-slate-100">{inst.name}</div>
              <div className="text-xs text-slate-400">{inst.country ?? '—'}</div>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}
