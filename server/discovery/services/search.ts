import { query, queryOne } from '../../core/db';
import type { Entity } from '../../core/types';
import type {
  BuyerListResponse,
  BuyerSummary,
  DiscoverySearchResult,
  GraphResponse,
  GraphEdgeSummary,
  GraphNode,
  PatentSummary,
  ResearchListResponse,
  ResearchProjectSummary,
  SearchResponse,
  SupplierListResponse,
  SupplierSummary,
  DataQualityInfo,
  RelationSummary,
  EvidenceSummary,
} from '../types';

/**
 * GLOBAL DISCOVERY ENGINE — Global search, supplier/buyer discovery,
 * graph, and research/patent queries. Read-only services.
 */

const SEARCH_TYPES = [
  'company',
  'product',
  'service',
  'technology',
  'investor',
  'research_institution',
  'patent',
  'business_opportunity',
  'supplier',
  'buyer',
];

function buildDataQuality(entity: Entity, evidenceCount: number, hasUrl: boolean): DataQualityInfo {
  const confidenceExplanation =
    entity.verification_status === 'verified'
      ? `Verified record backed by ${evidenceCount} evidence source(s).`
      : entity.verification_status === 'pending_review'
        ? `Pending human review; ${evidenceCount} evidence source(s) collected so far.`
        : entity.verification_status === 'rejected'
          ? 'Rejected during verification; do not rely on this record.'
          : `Unverified; based on ${evidenceCount} evidence source(s). Confidence reflects data completeness.`;

  return {
    source_count: evidenceCount,
    has_source_url: hasUrl,
    collected_at: entity.updated_at ?? entity.created_at,
    verification_status: entity.verification_status,
    confidence: entity.confidence,
    confidence_explanation: confidenceExplanation,
    is_synthetic: entity.is_synthetic === 1,
  };
}

interface EvidenceCountRow {
  subject_entity_id: string | null;
  object_entity_id: string | null;
}

export function globalSearch(filters: {
  q?: string;
  types?: string[];
  countries?: string[];
  industries?: string[];
  region?: string;
  verification_status?: string;
  limit?: number;
  offset?: number;
}): SearchResponse {
  const where: string[] = [];
  const params: Array<string | number> = [];

  if (filters.q) {
    where.push(
      '(name LIKE ? OR name_cs LIKE ? OR description LIKE ? OR description_cs LIKE ? OR industry LIKE ?)',
    );
    const like = `%${filters.q}%`;
    params.push(like, like, like, like, like);
  }
  const types = (filters.types ?? []).filter((t) => SEARCH_TYPES.includes(t));
  if (types.length > 0) {
    where.push(`entity_type IN (${types.map(() => '?').join(',')})`);
    params.push(...types);
  }
  if (filters.countries && filters.countries.length > 0) {
    where.push(`country IN (${filters.countries.map(() => '?').join(',')})`);
    params.push(...filters.countries);
  }
  if (filters.industries && filters.industries.length > 0) {
    where.push(`industry IN (${filters.industries.map(() => '?').join(',')})`);
    params.push(...filters.industries);
  }
  if (filters.region) {
    where.push('region = ?');
    params.push(filters.region);
  }
  if (filters.verification_status) {
    where.push('verification_status = ?');
    params.push(filters.verification_status);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const limit = Math.min(Math.max(filters.limit ?? 50, 1), 200);
  const offset = Math.max(filters.offset ?? 0, 0);

  const totalRow = queryOne<{ count: number }>(
    `SELECT COUNT(*) AS count FROM entities ${whereSql}`,
    params,
  );
  const rows = query<Entity>(
    `SELECT * FROM entities ${whereSql} ORDER BY confidence DESC, name ASC LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );

  const evidenceRows = query<EvidenceCountRow>(
    `SELECT subject_entity_id, object_entity_id FROM evidence
      WHERE subject_entity_id IS NOT NULL`,
  );
  const evidenceCounts = new Map<string, number>();
  for (const row of evidenceRows) {
    for (const id of [row.subject_entity_id, row.object_entity_id]) {
      if (id) evidenceCounts.set(id, (evidenceCounts.get(id) ?? 0) + 1);
    }
  }
  const sourceUrlRows = query<{ subject_entity_id: string }>(
    `SELECT DISTINCT subject_entity_id FROM evidence
      WHERE source_url IS NOT NULL AND subject_entity_id IS NOT NULL`,
  );
  const hasSourceUrl = new Set(sourceUrlRows.map((r) => r.subject_entity_id));

  const results: DiscoverySearchResult[] = rows.map((entity) => {
    const evidenceCount = evidenceCounts.get(entity.id) ?? 0;
    return {
      entity,
      evidence_count: evidenceCount,
      relation_count: countRelations(entity.id),
      data_quality: buildDataQuality(entity, evidenceCount, hasSourceUrl.has(entity.id)),
    };
  });

  return { total: totalRow?.count ?? 0, results };
}

function countRelations(entityId: string): number {
  const row = queryOne<{ count: number }>(
    `SELECT COUNT(*) AS count FROM kg_edges
      WHERE subject_entity_id = ? OR object_entity_id = ?`,
    [entityId, entityId],
  );
  return row?.count ?? 0;
}

// ------------------------------------------------------------ Suppliers

export function listSuppliers(filters: {
  q?: string;
  country?: string;
  industry?: string;
  verification_status?: string;
  category?: string;
}): SupplierListResponse {
  const where: string[] = [`e.entity_type = 'supplier'`];
  const params: Array<string | number> = [];

  if (filters.q) {
    where.push('(e.name LIKE ? OR e.name_cs LIKE ? OR e.description LIKE ?)');
    const like = `%${filters.q}%`;
    params.push(like, like, like);
  }
  if (filters.country) {
    where.push('e.country = ?');
    params.push(filters.country);
  }
  if (filters.industry) {
    where.push('e.industry = ?');
    params.push(filters.industry);
  }
  if (filters.verification_status) {
    where.push('e.verification_status = ?');
    params.push(filters.verification_status);
  }
  if (filters.category) {
    where.push(
      `EXISTS (SELECT 1 FROM supplier_capabilities sc WHERE sc.supplier_entity_id = e.id AND sc.category = ?)`,
    );
    params.push(filters.category);
  }

  const rows = query<Entity & { capability_count: number; categories: string | null; evidence_count: number }>(
    `SELECT e.*,
       (SELECT COUNT(*) FROM supplier_capabilities sc WHERE sc.supplier_entity_id = e.id) AS capability_count,
       (SELECT GROUP_CONCAT(DISTINCT sc.category) FROM supplier_capabilities sc WHERE sc.supplier_entity_id = e.id) AS categories,
       (SELECT COUNT(*) FROM evidence ev WHERE ev.subject_entity_id = e.id OR ev.object_entity_id = e.id) AS evidence_count
     FROM entities e
     WHERE ${where.join(' AND ')}
     ORDER BY e.confidence DESC, e.name ASC`,
    params,
  );

  const suppliers: SupplierSummary[] = rows.map((row) => ({
    entity: row,
    capability_count: row.capability_count,
    top_categories: (row.categories ?? '').split(',').filter(Boolean).slice(0, 3),
    evidence_count: row.evidence_count,
  }));

  return { total: suppliers.length, suppliers };
}

export function getSupplierDetail(entityId: string) {
  const entity = queryOne<Entity>(
    `SELECT * FROM entities WHERE id = ? AND entity_type = 'supplier'`,
    [entityId],
  );
  if (!entity) return undefined;

  const capabilities = query<{
    id: string; name: string; name_cs: string | null; category: string;
    description: string | null; certifications_json: string;
    capacity_estimate: string | null; evidence_id: string | null;
  }>(
    'SELECT * FROM supplier_capabilities WHERE supplier_entity_id = ?',
    [entityId],
  );

  return {
    entity,
    capabilities: capabilities.map((c) => ({
      id: c.id,
      name: c.name,
      name_cs: c.name_cs,
      category: c.category,
      description: c.description,
      certifications: parseArray(c.certifications_json),
      capacity_estimate: c.capacity_estimate,
      evidence_id: c.evidence_id,
    })),
    evidence: listEvidence(entityId),
    relations: listRelations(entityId),
  };
}

// --------------------------------------------------------------- Buyers

export function listBuyers(filters: {
  q?: string;
  country?: string;
  industry?: string;
  verification_status?: string;
  category?: string;
}): BuyerListResponse {
  const where: string[] = [`e.entity_type = 'buyer'`];
  const params: Array<string | number> = [];

  if (filters.q) {
    where.push('(e.name LIKE ? OR e.name_cs LIKE ? OR e.description LIKE ?)');
    const like = `%${filters.q}%`;
    params.push(like, like, like);
  }
  if (filters.country) {
    where.push('e.country = ?');
    params.push(filters.country);
  }
  if (filters.industry) {
    where.push('e.industry = ?');
    params.push(filters.industry);
  }
  if (filters.verification_status) {
    where.push('e.verification_status = ?');
    params.push(filters.verification_status);
  }
  if (filters.category) {
    where.push(
      `EXISTS (SELECT 1 FROM procurement_needs pn WHERE pn.buyer_entity_id = e.id AND pn.category = ?)`,
    );
    params.push(filters.category);
  }

  const rows = query<Entity & { need_count: number; categories: string | null; evidence_count: number }>(
    `SELECT e.*,
       (SELECT COUNT(*) FROM procurement_needs pn WHERE pn.buyer_entity_id = e.id) AS need_count,
       (SELECT GROUP_CONCAT(DISTINCT pn.category) FROM procurement_needs pn WHERE pn.buyer_entity_id = e.id) AS categories,
       (SELECT COUNT(*) FROM evidence ev WHERE ev.subject_entity_id = e.id OR ev.object_entity_id = e.id) AS evidence_count
     FROM entities e
     WHERE ${where.join(' AND ')}
     ORDER BY e.confidence DESC, e.name ASC`,
    params,
  );

  const buyers: BuyerSummary[] = rows.map((row) => ({
    entity: row,
    need_count: row.need_count,
    top_categories: (row.categories ?? '').split(',').filter(Boolean).slice(0, 3),
    evidence_count: row.evidence_count,
  }));

  return { total: buyers.length, buyers };
}

export function getBuyerDetail(entityId: string) {
  const entity = queryOne<Entity>(
    `SELECT * FROM entities WHERE id = ? AND entity_type = 'buyer'`,
    [entityId],
  );
  if (!entity) return undefined;

  const needs = query<{
    id: string; title: string; title_cs: string | null; category: string;
    quantity: string | null; required_certifications_json: string;
    deadline: string | null; evidence_id: string | null;
  }>(
    'SELECT * FROM procurement_needs WHERE buyer_entity_id = ?',
    [entityId],
  );

  return {
    entity,
    needs: needs.map((n) => ({
      id: n.id,
      title: n.title,
      title_cs: n.title_cs,
      category: n.category,
      quantity: n.quantity,
      required_certifications: parseArray(n.required_certifications_json),
      deadline: n.deadline,
      evidence_id: n.evidence_id,
    })),
    evidence: listEvidence(entityId),
    relations: listRelations(entityId),
  };
}

// ------------------------------------------------------- Knowledge graph

export function getGraph(filters: {
  entityTypes?: string[];
  predicates?: string[];
  country?: string;
  includeSynthetic?: boolean;
}): GraphResponse {
  const where: string[] = [];
  const params: Array<string | number> = [];

  if (filters.predicates && filters.predicates.length > 0) {
    where.push(`e.predicate IN (${filters.predicates.map(() => '?').join(',')})`);
    params.push(...filters.predicates);
  }
  if (!filters.includeSynthetic) {
    where.push('e.is_synthetic = 0');
  }

  const edges = query<{
    id: string; subject_entity_id: string; predicate: string;
    object_entity_id: string; weight: number; evidence_id: string | null;
    is_synthetic: number;
  }>(
    `SELECT e.id, e.subject_entity_id, e.predicate, e.object_entity_id,
            e.weight, e.evidence_id, e.is_synthetic
     FROM kg_edges e
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}`,
    params,
  );

  const nodeIds = new Set<string>();
  for (const edge of edges) {
    nodeIds.add(edge.subject_entity_id);
    nodeIds.add(edge.object_entity_id);
  }

  const nodes: GraphNode[] = [];
  for (const id of nodeIds) {
    const entity = queryOne<Entity>('SELECT * FROM entities WHERE id = ?', [id]);
    if (!entity) continue;
    if (filters.entityTypes && filters.entityTypes.length > 0) {
      if (!filters.entityTypes.includes(entity.entity_type)) continue;
    }
    if (filters.country && entity.country !== filters.country) continue;
    nodes.push({
      id: entity.id,
      label: entity.name,
      entity_type: entity.entity_type,
      country: entity.country,
      verification_status: entity.verification_status,
      is_synthetic: entity.is_synthetic === 1,
    });
  }

  const nodeIdsFiltered = new Set(nodes.map((n) => n.id));
  const edgeSummaries: GraphEdgeSummary[] = edges
    .filter((e) => nodeIdsFiltered.has(e.subject_entity_id) && nodeIdsFiltered.has(e.object_entity_id))
    .map((e) => ({
      id: e.id,
      subject: e.subject_entity_id,
      predicate: e.predicate,
      object: e.object_entity_id,
      weight: e.weight,
      evidence_id: e.evidence_id,
      is_synthetic: e.is_synthetic === 1,
    }));

  return { nodes, edges: edgeSummaries };
}

export function getEntityRelations(entityId: string): RelationSummary[] {
  return listRelations(entityId);
}

// --------------------------------------------- Research and patent discovery

export function listResearch(): ResearchListResponse {
  const projects = query<{
    id: string; title: string; field: string; institution_entity_id: string;
    start_year: number | null; end_year: number | null; funding: string | null;
    evidence_id: string;
  }>(
    `SELECT rp.*, e.name AS institution_name
     FROM research_projects rp JOIN entities e ON e.id = rp.institution_entity_id
     ORDER BY rp.end_year DESC NULLS LAST, rp.start_year DESC`,
  );

  const patents = query<{
    id: string; patent_number: string; title: string; technology_category: string;
    filing_year: number | null; jurisdiction: string | null; holder_entity_id: string;
    holder_name: string; evidence_id: string;
  }>(
    `SELECT p.id, p.patent_number, p.title, p.technology_category, p.filing_year,
            p.jurisdiction, p.holder_entity_id, e.name AS holder_name, p.evidence_id
     FROM patents p JOIN entities e ON e.id = p.holder_entity_id
     ORDER BY p.filing_year DESC`,
  );

  const institutions = query<Entity>(
    `SELECT * FROM entities WHERE entity_type = 'research_institution' ORDER BY name ASC`,
  );

  const projectSummaries: ResearchProjectSummary[] = projects.map((p) => ({
    id: p.id,
    title: p.title,
    field: p.field,
    institution_name: (p as unknown as { institution_name: string | null }).institution_name ?? '',
    institution_entity_id: p.institution_entity_id,
    start_year: p.start_year,
    end_year: p.end_year,
    funding: p.funding,
    evidence_id: p.evidence_id,
  }));

  const patentSummaries: PatentSummary[] = patents.map((p) => ({
    id: p.id,
    patent_number: p.patent_number,
    title: p.title,
    technology_category: p.technology_category,
    filing_year: p.filing_year,
    jurisdiction: p.jurisdiction,
    holder_entity_id: p.holder_entity_id,
    holder_name: p.holder_name,
    evidence_id: p.evidence_id,
  }));

  return { projects: projectSummaries, patents: patentSummaries, institutions };
}

// ------------------------------------------------------------- helpers

function parseArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function listEvidence(entityId: string): EvidenceSummary[] {
  const rows = query<{
    id: string; evidence_type: string; title: string; source_url: string | null;
    source_name: string | null; collected_at: string; is_synthetic: number;
  }>(
    `SELECT id, evidence_type, title, source_url, source_name, collected_at, is_synthetic
     FROM evidence
     WHERE subject_entity_id = ? OR object_entity_id = ?
     ORDER BY collected_at DESC`,
    [entityId, entityId],
  );
  return rows.map((r) => ({
    id: r.id,
    evidence_type: r.evidence_type,
    title: r.title,
    source_url: r.source_url,
    source_name: r.source_name,
    collected_at: r.collected_at,
    is_synthetic: r.is_synthetic === 1,
  }));
}

function listRelations(entityId: string): RelationSummary[] {
  const outgoing = query<{
    id: string; predicate: string; object_entity_id: string; weight: number;
    evidence_id: string | null; is_synthetic: number;
  }>(
    `SELECT id, predicate, object_entity_id, weight, evidence_id, is_synthetic
     FROM kg_edges WHERE subject_entity_id = ?`,
    [entityId],
  );
  const incoming = query<{
    id: string; predicate: string; subject_entity_id: string; weight: number;
    evidence_id: string | null; is_synthetic: number;
  }>(
    `SELECT id, predicate, subject_entity_id, weight, evidence_id, is_synthetic
     FROM kg_edges WHERE object_entity_id = ?`,
    [entityId],
  );

  const relations: RelationSummary[] = [];
  for (const row of outgoing) {
    const other = queryOne<Entity>('SELECT * FROM entities WHERE id = ?', [row.object_entity_id]);
    if (!other) continue;
    relations.push({
      edge_id: row.id,
      predicate: row.predicate,
      direction: 'outgoing',
      other_entity_id: other.id,
      other_entity_name: other.name,
      other_entity_type: other.entity_type,
      weight: row.weight,
      evidence_id: row.evidence_id,
      is_synthetic: row.is_synthetic === 1,
    });
  }
  for (const row of incoming) {
    const other = queryOne<Entity>('SELECT * FROM entities WHERE id = ?', [row.subject_entity_id]);
    if (!other) continue;
    relations.push({
      edge_id: row.id,
      predicate: row.predicate,
      direction: 'incoming',
      other_entity_id: other.id,
      other_entity_name: other.name,
      other_entity_type: other.entity_type,
      weight: row.weight,
      evidence_id: row.evidence_id,
      is_synthetic: row.is_synthetic === 1,
    });
  }
  return relations;
}
