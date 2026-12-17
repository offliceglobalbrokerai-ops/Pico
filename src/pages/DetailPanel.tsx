import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { discoveryApi, type EntityDto } from '@/api/discovery';
import type {
  BuyerDetailDto,
  EvidenceSummaryDto,
  RelationSummaryDto,
  SupplierDetailDto,
} from '@/api/types';
import { Badge, Card, ErrorState, PageHeader, Spinner, VerificationBadge } from '@/components/discovery/ui';
import { useI18n } from '@/i18n/I18nProvider';
import type { TranslationKey } from '@/i18n';

type Detail = (SupplierDetailDto | BuyerDetailDto) & { entity: EntityDto };

export function DetailPanel({ entityType, entityId, onBack }: { entityType: string; entityId: string; onBack: () => void }) {
  const { t } = useI18n();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const isBuyer = entityType === 'buyer';
      const response = isBuyer
        ? await discoveryApi.buyerDetail(entityId)
        : entityType === 'supplier'
          ? await discoveryApi.supplierDetail(entityId)
          : await fetchGenericEntity(entityId);
      setDetail(response as Detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load detail');
    } finally {
      setLoading(false);
    }
  }, [entityType, entityId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!detail) return <ErrorState message={t('search.noResults')} />;

  const { entity } = detail;
  const isBuyer = 'needs' in detail;

  return (
    <div>
      <button
        onClick={onBack}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-400 transition hover:text-cyan-300"
      >
        <ArrowLeft className="h-4 w-4" /> {t('common.back')}
      </button>
      <PageHeader
        title={entity.name}
        subtitle={`${entity.country ?? '—'} · ${entity.industry ?? '—'}`}
        actions={<VerificationBadge status={entity.verification_status} isSynthetic={entity.is_synthetic === 1} />}
      />

      {entity.description && (
        <Card className="mb-6 p-4">
          <p className="text-sm text-slate-300">{entity.description}</p>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="mb-3 font-semibold text-slate-100">{t('detail.dataQuality')}</h3>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-slate-500">{t('common.status')}</dt>
              <dd><VerificationBadge status={entity.verification_status} isSynthetic={entity.is_synthetic === 1} /></dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">{t('detail.collectedAt')}</dt>
              <dd className="text-slate-300">{entity.updated_at}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">{t('quality.confidence')}</dt>
              <dd className="text-slate-300">{Math.round(entity.confidence * 100)}%</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">{t('common.type')}</dt>
              <dd className="text-slate-300">{t(`search.type.${entity.entity_type}` as TranslationKey)}</dd>
            </div>
          </dl>
        </Card>

        <Card className="p-5">
          <h3 className="mb-3 font-semibold text-slate-100">
            {isBuyer ? t('detail.needs') : t('detail.capabilities')}
          </h3>
          {'needs' in detail ? (
            detail.needs.length === 0 ? (
              <p className="text-sm text-slate-400">{t('detail.noEvidence')}</p>
            ) : (
              <ul className="space-y-2">
                {detail.needs.map((need) => (
                  <li key={need.id} className="rounded-lg border border-slate-700/60 p-3 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-medium text-slate-100">{need.title}</span>
                      <Badge tone="accent">{need.category}</Badge>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-slate-400">
                      {need.quantity && <span>{t('detail.quantity')}: {need.quantity}</span>}
                      {need.deadline && <span>{t('detail.deadline')}: {need.deadline}</span>}
                    </div>
                    {need.required_certifications.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {need.required_certifications.map((cert) => (
                          <Badge key={cert}>{cert}</Badge>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )
          ) : detail.capabilities.length === 0 ? (
            <p className="text-sm text-slate-400">{t('detail.noEvidence')}</p>
          ) : (
            <ul className="space-y-2">
              {detail.capabilities.map((cap) => (
                <li key={cap.id} className="rounded-lg border border-slate-700/60 p-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium text-slate-100">{cap.name}</span>
                    <Badge tone="accent">{cap.category}</Badge>
                  </div>
                  {cap.description && <p className="mt-1 text-xs text-slate-400">{cap.description}</p>}
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {cap.certifications.map((cert) => (
                      <Badge key={cert}>{cert}</Badge>
                    ))}
                  </div>
                  {cap.capacity_estimate && (
                    <div className="mt-1 text-xs text-slate-400">{t('detail.capacity')}: {cap.capacity_estimate}</div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <h3 className="mb-3 font-semibold text-slate-100">{t('detail.evidence')}</h3>
          {detail.evidence.length === 0 ? (
            <p className="text-sm text-slate-400">{t('detail.noEvidence')}</p>
          ) : (
            <ul className="space-y-2">
              {detail.evidence.map((ev: EvidenceSummaryDto) => (
                <li key={ev.id} className="rounded-lg border border-slate-700/60 p-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-slate-200">{ev.title}</span>
                    <Badge tone={ev.is_synthetic ? 'synthetic' : 'accent'}>
                      {ev.is_synthetic ? t('quality.synthetic') : ev.evidence_type}
                    </Badge>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {ev.source_name ?? '—'} · {ev.collected_at}
                  </div>
                  {ev.source_url && (
                    <a
                      href={ev.source_url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="mt-1 inline-flex items-center gap-1 text-xs text-cyan-300 hover:underline"
                    >
                      {ev.source_url.length > 60 ? `${ev.source_url.slice(0, 58)}…` : ev.source_url}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <h3 className="mb-3 font-semibold text-slate-100">{t('detail.relations')}</h3>
          {detail.relations.length === 0 ? (
            <p className="text-sm text-slate-400">{t('detail.noRelations')}</p>
          ) : (
            <ul className="space-y-2">
              {detail.relations.map((rel: RelationSummaryDto) => (
                <li key={rel.edge_id} className="rounded-lg border border-slate-700/60 p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={rel.direction === 'outgoing' ? 'accent' : 'neutral'}>
                      {rel.direction === 'outgoing' ? t('detail.outgoing') : t('detail.incoming')}
                    </Badge>
                    <span className="font-medium text-slate-200">{rel.predicate}</span>
                    <span className="text-slate-400">→ {rel.other_entity_name}</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {rel.other_entity_type} · weight {Math.round(rel.weight * 100)}%
                    {rel.evidence_id ? ` · ${t('quality.sources')}: ${rel.evidence_id}` : ''}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

async function fetchGenericEntity(entityId: string): Promise<Detail> {
  // For non-supplier/buyer types, fall back to search results by id.
  const response = await discoveryApi.search({ limit: 200 });
  const match = response.results.find((r) => r.entity.id === entityId);
  if (!match) throw new Error('Record not found');
  return {
    entity: match.entity,
    capabilities: [],
    needs: [],
    evidence: [],
    relations: [],
  } as unknown as Detail;
}
