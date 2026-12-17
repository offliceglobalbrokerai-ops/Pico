import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link2 } from 'lucide-react';
import { discoveryApi } from '@/api/discovery';
import type { GraphEdgeDto, GraphNodeDto } from '@/api/types';
import { Badge, Card, EmptyState, ErrorState, PageHeader, Spinner } from '@/components/discovery/ui';
import { useI18n } from '@/i18n/I18nProvider';
import type { TranslationKey } from '@/i18n';

const PREDICATES = [
  'supplies', 'procures_from', 'partner_of', 'invested_in',
  'researched_at', 'patented', 'located_in', 'subsidiary_of',
  'manufactures', 'related_to',
];

const TYPE_COLORS: Record<string, string> = {
  supplier: '#22d3ee',
  buyer: '#34d399',
  company: '#60a5fa',
  product: '#fbbf24',
  technology: '#f472b6',
  investor: '#a78bfa',
  research_institution: '#4ade80',
  patent: '#fb923c',
  business_opportunity: '#e879f9',
  service: '#facc15',
};

// Simple deterministic layout: group nodes by type in a circle.
function computeLayout(nodes: GraphNodeDto[]): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>();
  const byType = new Map<string, GraphNodeDto[]>();
  for (const node of nodes) {
    const list = byType.get(node.entity_type) ?? [];
    list.push(node);
    byType.set(node.entity_type, list);
  }
  const typeKeys = [...byType.keys()];
  const R = 220;
  typeKeys.forEach((type, typeIndex) => {
    const list = byType.get(type)!;
    const typeAngle = (typeIndex / typeKeys.length) * Math.PI * 2;
    const cx = 320 + R * Math.cos(typeAngle);
    const cy = 260 + R * Math.sin(typeAngle) * 0.8;
    list.forEach((node, nodeIndex) => {
      const a = (nodeIndex / list.length) * Math.PI * 2;
      const r = list.length === 1 ? 0 : 55 + 12 * list.length;
      positions.set(node.id, {
        x: cx + r * Math.cos(a),
        y: cy + r * Math.sin(a) * 0.7,
      });
    });
  });
  return positions;
}

export function GraphPage({ onOpenDetail }: { onOpenDetail: (type: string, id: string) => void }) {
  const { t } = useI18n();
  const [nodes, setNodes] = useState<GraphNodeDto[]>([]);
  const [edges, setEdges] = useState<GraphEdgeDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [predicateFilter, setPredicateFilter] = useState('');
  const [showSynthetic, setShowSynthetic] = useState(true);
  const [selected, setSelected] = useState<GraphNodeDto | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await discoveryApi.graph({
        predicates: predicateFilter ? [predicateFilter] : undefined,
        include_synthetic: showSynthetic,
      });
      setNodes(response.nodes);
      setEdges(response.edges);
      setSelected(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load graph');
    } finally {
      setLoading(false);
    }
  }, [predicateFilter, showSynthetic]);

  useEffect(() => {
    void load();
  }, [load]);

  const positions = useMemo(() => computeLayout(nodes), [nodes]);

  const connectedEdges = useMemo(
    () => (selected ? edges.filter((e) => e.subject === selected.id || e.object === selected.id) : edges),
    [edges, selected],
  );

  const selectedEvidenceIds = new Set(connectedEdges.map((e) => e.evidence_id).filter(Boolean));

  if (loading) return <Spinner />;

  return (
    <div>
      <PageHeader title={t('graph.title')} subtitle={t('graph.subtitle')} />
      <Card className="mb-6 p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <select
            value={predicateFilter}
            onChange={(e) => setPredicateFilter(e.target.value)}
            className="rounded-lg border border-slate-600 bg-[#0a1220] px-3 py-2 text-sm text-slate-200 focus:border-cyan-400 focus:outline-none"
          >
            <option value="">{t('graph.filterPredicate')}: {t('common.all')}</option>
            {PREDICATES.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={showSynthetic}
              onChange={(e) => setShowSynthetic(e.target.checked)}
              className="h-4 w-4 accent-cyan-400"
            />
            {t('graph.showSynthetic')}
          </label>
          <span className="ml-auto text-xs text-slate-500">
            {nodes.length} nodes · {connectedEdges.length} edges
          </span>
        </div>
      </Card>

      {error && <ErrorState message={error} onRetry={() => void load()} />}
      {!error && edges.length === 0 && <EmptyState message={t('graph.noEdges')} />}
      {!error && edges.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="overflow-hidden p-0 lg:col-span-2">
            <svg viewBox="0 0 640 520" className="h-[520px] w-full">
              {connectedEdges.map((edge) => {
                const a = positions.get(edge.subject);
                const b = positions.get(edge.object);
                if (!a || !b) return null;
                const highlighted = selectedEvidenceIds.has(edge.id) || !selected;
                return (
                  <g key={edge.id}>
                    <line
                      x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                      stroke={edge.is_synthetic ? '#a78bfa55' : highlighted ? '#22d3ee66' : '#33415566'}
                      strokeWidth={highlighted ? 2 : 1}
                    />
                    <text
                      x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 4}
                      textAnchor="middle"
                      className="fill-slate-500"
                      fontSize="9"
                    >
                      {edge.predicate}
                    </text>
                  </g>
                );
              })}
              {nodes.map((node) => {
                const pos = positions.get(node.id);
                if (!pos) return null;
                const isSelected = selected?.id === node.id;
                const color = TYPE_COLORS[node.entity_type] ?? '#94a3b8';
                return (
                  <g
                    key={node.id}
                    transform={`translate(${pos.x},${pos.y})`}
                    onClick={() => setSelected(isSelected ? null : node)}
                    className="cursor-pointer"
                  >
                    <circle
                      r={isSelected ? 11 : 8}
                      fill={color}
                      fillOpacity={isSelected ? 1 : 0.85}
                      stroke={isSelected ? '#fff' : '#0a1220'}
                      strokeWidth={isSelected ? 2.5 : 1.5}
                    />
                    <text
                      y={22}
                      textAnchor="middle"
                      fontSize="10"
                      className={isSelected ? 'fill-slate-100' : 'fill-slate-400'}
                    >
                      {node.label.length > 22 ? `${node.label.slice(0, 20)}…` : node.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </Card>

          <Card className="p-5">
            {selected ? (
              <>
                <div className="mb-1 text-xs uppercase tracking-wide text-slate-500">{t('graph.selected')}</div>
                <h3 className="text-lg font-semibold text-slate-100">{selected.label}</h3>
                <p className="mt-1 text-xs text-slate-400">
                  {t(`search.type.${selected.entity_type}` as TranslationKey)} · {selected.country ?? '—'}
                </p>
                <div className="mt-3">
                  <Badge tone={selected.is_synthetic ? 'synthetic' : 'accent'}>
                    {selected.is_synthetic ? t('quality.synthetic') : t('quality.real')}
                  </Badge>
                </div>
                <h4 className="mt-5 text-sm font-medium text-slate-200">{t('detail.relations')}</h4>
                <ul className="mt-2 space-y-2">
                  {connectedEdges
                    .filter((e) => e.subject === selected.id || e.object === selected.id)
                    .map((edge) => (
                      <li key={edge.id} className="rounded-lg border border-slate-700/60 p-2.5 text-xs">
                        <div className="flex items-center gap-1.5 text-slate-300">
                          <Link2 className="h-3 w-3 text-cyan-400" />
                          <span className="font-medium">{edge.predicate}</span>
                          <span className="text-slate-500">→</span>
                          <span>
                            {nodes.find((n) => n.id === (edge.subject === selected.id ? edge.object : edge.subject))?.label ?? '—'}
                          </span>
                        </div>
                        {edge.evidence_id && (
                          <div className="mt-1 text-slate-500">
                            {t('graph.evidenceFor')}: {edge.evidence_id}
                          </div>
                        )}
                      </li>
                    ))}
                </ul>
                <button
                  onClick={() => onOpenDetail(selected.entity_type, selected.id)}
                  className="mt-4 w-full rounded-lg border border-cyan-500/40 px-4 py-2 text-sm text-cyan-300 transition hover:bg-cyan-500/10"
                >
                  {t('detail.dataQuality')} →
                </button>
              </>
            ) : (
              <p className="text-sm text-slate-400">{t('graph.clickNode')}</p>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
