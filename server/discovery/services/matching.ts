import { generateId, query, queryOne, run } from '../../core/db';
import { addEvidence, writeAudit } from '../../core/registry';
import type { BuyerProfile, Entity, SupplierProfile } from '../../core/types';
import type {
  MatchExplanationResult,
  MatchFactorDetail,
} from '../types';

/**
 * GLOBAL DISCOVERY ENGINE — Intelligent Matching service.
 *
 * Deterministic, explainable compatibility scoring between buyers and suppliers.
 * Rules:
 *  - Scores are derived ONLY from stored facts (capabilities vs. needs,
 *    country, certifications, evidence coverage).
 *  - Never invents verified facts. If data is missing, the factor scores 0
 *    and the gap is reported in missing_information.
 *  - Every match explanation states that it is decision support, not a
 *    verified business fact.
 */

interface SupplierCapabilityRow {
  id: string;
  supplier_entity_id: string;
  name: string;
  name_cs: string | null;
  category: string;
  description: string | null;
  certifications_json: string;
  capacity_estimate: string | null;
  evidence_id: string | null;
}

interface ProcurementNeedRow {
  id: string;
  buyer_entity_id: string;
  title: string;
  title_cs: string | null;
  category: string;
  quantity: string | null;
  required_certifications_json: string;
  deadline: string | null;
  evidence_id: string | null;
}

function parseJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function getSupplierProfile(entityId: string): SupplierProfile | undefined {
  const entity = queryOne<Entity>(
    `SELECT * FROM entities WHERE id = ? AND entity_type = 'supplier'`,
    [entityId],
  );
  if (!entity) return undefined;
  const capabilities = query<SupplierCapabilityRow>(
    'SELECT * FROM supplier_capabilities WHERE supplier_entity_id = ?',
    [entityId],
  );
  const evidence = queryOne<{ count: number }>(
    `SELECT COUNT(*) AS count FROM evidence
      WHERE subject_entity_id = ? OR object_entity_id = ?`,
    [entityId, entityId],
  );
  return {
    entity_id: entity.id,
    name: entity.name,
    country: entity.country,
    region: entity.region,
    industry: entity.industry,
    verification_status: entity.verification_status,
    is_synthetic: entity.is_synthetic === 1,
    confidence: entity.confidence,
    products: capabilities.map((c) => ({
      id: c.id,
      name: c.name,
      category: c.category,
      description: c.description,
      certifications: parseJsonArray(c.certifications_json),
      capacity_estimate: c.capacity_estimate,
    })),
    evidence_count: evidence?.count ?? 0,
  };
}

export function getBuyerProfile(entityId: string): BuyerProfile | undefined {
  const entity = queryOne<Entity>(
    `SELECT * FROM entities WHERE id = ? AND entity_type = 'buyer'`,
    [entityId],
  );
  if (!entity) return undefined;
  const needs = query<ProcurementNeedRow>(
    'SELECT * FROM procurement_needs WHERE buyer_entity_id = ?',
    [entityId],
  );
  const evidence = queryOne<{ count: number }>(
    `SELECT COUNT(*) AS count FROM evidence
      WHERE subject_entity_id = ? OR object_entity_id = ?`,
    [entityId, entityId],
  );
  return {
    entity_id: entity.id,
    name: entity.name,
    country: entity.country,
    region: entity.region,
    industry: entity.industry,
    verification_status: entity.verification_status,
    is_synthetic: entity.is_synthetic === 1,
    confidence: entity.confidence,
    procurement_needs: needs.map((n) => ({
      id: n.id,
      title: n.title,
      category: n.category,
      quantity: n.quantity,
      required_certifications: parseJsonArray(n.required_certifications_json),
      deadline: n.deadline,
    })),
    evidence_count: evidence?.count ?? 0,
  };
}

const WEIGHTS = {
  category_fit: 0.35,
  country_proximity: 0.2,
  certifications: 0.2,
  capacity: 0.1,
  data_completeness: 0.15,
} as const;

export function explainMatch(
  buyerId: string,
  supplierId: string,
): MatchExplanationResult | undefined {
  const buyerEntity = queryOne<Entity>('SELECT * FROM entities WHERE id = ?', [buyerId]);
  const supplierEntity = queryOne<Entity>('SELECT * FROM entities WHERE id = ?', [supplierId]);
  if (!buyerEntity || !supplierEntity) return undefined;

  const needs = query<ProcurementNeedRow>(
    'SELECT * FROM procurement_needs WHERE buyer_entity_id = ?',
    [buyerId],
  );
  const capabilities = query<SupplierCapabilityRow>(
    'SELECT * FROM supplier_capabilities WHERE supplier_entity_id = ?',
    [supplierId],
  );

  const factors: MatchFactorDetail[] = [];
  const missing: string[] = [];
  const missingCs: string[] = [];
  const evidenceIds = new Set<string>();
  let hasAnyData = needs.length > 0 && capabilities.length > 0;

  // ---- 1. Category fit: do supplier capability categories overlap buyer need categories?
  const needCategories = new Set(needs.map((n) => n.category.toLowerCase()));
  const capCategories = new Set(capabilities.map((c) => c.category.toLowerCase()));
  let categoryScore = 0;
  if (needs.length === 0 || capabilities.length === 0) {
    missing.push('No procurement needs or no supplier capabilities recorded');
    missingCs.push('Chybí zaznamenané potřeby odběratele nebo schopnosti dodavatele');
  } else {
    const overlap = [...needCategories].filter((c) => capCategories.has(c));
    categoryScore = overlap.length > 0
      ? Math.min(1, overlap.length / Math.min(needCategories.size, 3))
      : 0;
    if (overlap.length === 0) {
      missing.push('No overlap between buyer need categories and supplier capability categories');
      missingCs.push('Žádná shoda mezi kategoriemi potřeb odběratele a schopnostmi dodavatele');
    }
  }
  factors.push({
    factor: 'Category fit',
    factor_cs: 'Shoda kategorií',
    weight: WEIGHTS.category_fit,
    score: categoryScore,
    detail: needs.length && capabilities.length
      ? `Buyer needs: ${[...needCategories].join(', ') || 'n/a'}; Supplier offers: ${[...capCategories].join(', ') || 'n/a'}`
      : 'Insufficient data on one or both sides',
    detail_cs: needs.length && capabilities.length
      ? `Potřeby odběratele: ${[...needCategories].join(', ') || 'n/a'}; Nabídka dodavatele: ${[...capCategories].join(', ') || 'n/a'}`
      : 'Nedostatečná data na jedné nebo obou stranách',
  });

  // ---- 2. Country / region proximity
  let countryScore = 0;
  if (!buyerEntity.country || !supplierEntity.country) {
    missing.push('Missing country for buyer or supplier');
    missingCs.push('Chybí země u odběratele nebo dodavatele');
  } else if (buyerEntity.country === supplierEntity.country) {
    countryScore = 1;
  } else if (buyerEntity.region && buyerEntity.region === supplierEntity.region) {
    countryScore = 0.6;
  }
  factors.push({
    factor: 'Geographic proximity',
    factor_cs: 'Geografická blízkost',
    weight: WEIGHTS.country_proximity,
    score: countryScore,
    detail: buyerEntity.country && supplierEntity.country
      ? `Buyer: ${buyerEntity.country}; Supplier: ${supplierEntity.country}`
      : 'Country information missing',
    detail_cs: buyerEntity.country && supplierEntity.country
      ? `Odběratel: ${buyerEntity.country}; Dodavatel: ${supplierEntity.country}`
      : 'Chybí informace o zemi',
  });

  // ---- 3. Certification compliance
  const requiredCerts = new Set(
    needs.flatMap((n) => parseJsonArray(n.required_certifications_json).map((c) => c.toUpperCase())),
  );
  const heldCerts = new Set(
    capabilities.flatMap((c) => parseJsonArray(c.certifications_json).map((c2) => c2.toUpperCase())),
  );
  let certScore = 0;
  if (requiredCerts.size === 0) {
    missing.push('Buyer has not specified required certifications');
    missingCs.push('Odběratel nespecifikoval požadované certifikace');
    certScore = 0.5; // neutral: unknown, not failing
  } else {
    const met = [...requiredCerts].filter((c) => heldCerts.has(c));
    certScore = met.length / requiredCerts.size;
    if (met.length < requiredCerts.size) {
      const gaps = [...requiredCerts].filter((c) => !heldCerts.has(c));
      missing.push(`Supplier lacks certifications: ${gaps.join(', ')}`);
      missingCs.push(`Dodavateli chybí certifikace: ${gaps.join(', ')}`);
    }
  }
  factors.push({
    factor: 'Certification compliance',
    factor_cs: 'Certifikace',
    weight: WEIGHTS.certifications,
    score: certScore,
    detail: requiredCerts.size
      ? `Required: ${[...requiredCerts].join(', ')}; Held: ${[...heldCerts].join(', ') || 'none recorded'}`
      : 'No certification requirements recorded',
    detail_cs: requiredCerts.size
      ? `Požadováno: ${[...requiredCerts].join(', ')}; Drženo: ${[...heldCerts].join(', ') || 'nezaznamenáno'}`
      : 'Nenahrány žádné požadavky na certifikace',
  });

  // ---- 4. Capacity fit (buyer quantity vs supplier capacity — indicative only)
  let capacityScore = 0;
  const quantity = needs.find((n) => n.quantity)?.quantity ?? null;
  const supplierCapacity = capabilities.find((c) => c.capacity_estimate)?.capacity_estimate ?? null;
  if (!quantity || !supplierCapacity) {
    missing.push('Capacity or quantity data incomplete');
    missingCs.push('Údaje o kapacitě nebo množství jsou neúplné');
  } else {
    const q = parseNumber(quantity);
    const cap = parseNumber(supplierCapacity);
    if (q !== null && cap !== null) {
      capacityScore = cap >= q ? 1 : Math.max(0.2, cap / q);
    }
  }
  factors.push({
    factor: 'Capacity fit',
    factor_cs: 'Kapacita',
    weight: WEIGHTS.capacity,
    score: capacityScore,
    detail: quantity && supplierCapacity
      ? `Buyer quantity: ${quantity}; Supplier capacity: ${supplierCapacity}`
      : 'Capacity data not available on both sides',
    detail_cs: quantity && supplierCapacity
      ? `Množství odběratele: ${quantity}; Kapacita dodavatele: ${supplierCapacity}`
      : 'Kapacitní data nejsou dostupná na obou stranách',
  });

  // ---- 5. Data completeness / evidence coverage
  const buyerEvidence = queryOne<{ count: number }>(
    `SELECT COUNT(*) AS count FROM evidence WHERE subject_entity_id = ? OR object_entity_id = ?`,
    [buyerId, buyerId],
  );
  const supplierEvidence = queryOne<{ count: number }>(
    `SELECT COUNT(*) AS count FROM evidence WHERE subject_entity_id = ? OR object_entity_id = ?`,
    [supplierId, supplierId],
  );
  const evidenceTotal = (buyerEvidence?.count ?? 0) + (supplierEvidence?.count ?? 0);
  const completenessScore = Math.min(1, evidenceTotal / 4);
  if (evidenceTotal === 0) {
    missing.push('No evidence records for either party');
    missingCs.push('Žádné důkazy pro žádnou ze stran');
  } else if (evidenceTotal < 4) {
    missing.push(`Only ${evidenceTotal} evidence record(s) — verification recommended`);
    missingCs.push(`Pouze ${evidenceTotal} důvod(y) — doporučeno ověření`);
  }
  for (const c of capabilities) if (c.evidence_id) evidenceIds.add(c.evidence_id);
  for (const n of needs) if (n.evidence_id) evidenceIds.add(n.evidence_id);

  factors.push({
    factor: 'Data completeness',
    factor_cs: 'Úplnost dat',
    weight: WEIGHTS.data_completeness,
    score: completenessScore,
    detail: `${evidenceTotal} evidence record(s) across both parties`,
    detail_cs: `${evidenceTotal} důvod(y) napříč oběma stranami`,
  });

  if (needs.length === 0 || capabilities.length === 0) hasAnyData = false;

  const total = factors.reduce((sum, f) => sum + f.weight * f.score, 0);
  const totalScore = Math.round(total * 100);
  const verdict: MatchExplanationResult['verdict'] = !hasAnyData
    ? 'insufficient_data'
    : totalScore >= 70
      ? 'strong'
      : totalScore >= 45
        ? 'moderate'
        : 'weak';

  return {
    buyer_id: buyerId,
    supplier_id: supplierId,
    total_score: totalScore,
    verdict,
    factors,
    missing_information: missing,
    missing_information_cs: missingCs,
    evidence_ids: [...evidenceIds],
    disclaimer:
      'This match is an automated estimate based on stored records. It is not a verified business fact and requires human review.',
    disclaimer_cs:
      'Tato shoda je automatický odhad založený na uložených záznamech. Není ověřeným obchodním faktem a vyžaduje lidské posouzení.',
  };
}

function parseNumber(raw: string): number | null {
  const match = raw.match(/[\d.,]+/);
  if (!match) return null;
  const value = Number.parseFloat(match[0].replace(/,/g, ''));
  return Number.isFinite(value) ? value : null;
}

export interface TopMatchRow {
  buyer_id: string;
  supplier_id: string;
  score: number;
}

/**
 * Compute top matches for every buyer/supplier pair that has enough data.
 * Used by the "opportunity engine" bridge: high-scoring pairs become
 * draft opportunities (status=draft, never published automatically).
 */
export function computeTopMatches(limit = 25): TopMatchRow[] {
  const buyers = query<Entity>(`SELECT * FROM entities WHERE entity_type = 'buyer'`);
  const suppliers = query<Entity>(`SELECT * FROM entities WHERE entity_type = 'supplier'`);
  const rows: TopMatchRow[] = [];
  for (const buyer of buyers) {
    for (const supplier of suppliers) {
      const explanation = explainMatch(buyer.id, supplier.id);
      if (explanation && explanation.verdict !== 'insufficient_data') {
        rows.push({
          buyer_id: buyer.id,
          supplier_id: supplier.id,
          score: explanation.total_score,
        });
      }
    }
  }
  return rows.sort((a, b) => b.score - a.score).slice(0, limit);
}

/**
 * Persist a match as a saved record + draft opportunity.
 * Human approval is required before anything beyond a draft exists.
 */
export function saveMatch(
  buyerId: string,
  supplierId: string,
  actor: string,
): { matchId: string; opportunityId: string; score: number } | undefined {
  const explanation = explainMatch(buyerId, supplierId);
  if (!explanation) return undefined;

  const buyer = getBuyerProfile(buyerId);
  const supplier = getSupplierProfile(supplierId);
  if (!buyer || !supplier) return undefined;

  const matchId = generateId('match');
  const opportunityId = generateId('opp');
  const factorsJson = JSON.stringify(explanation.factors);
  const explanationJson = JSON.stringify(explanation);

  run(
    `INSERT INTO opportunities (id, title, title_cs, description, opportunity_type,
       entity_a_id, entity_b_id, match_score, status, is_synthetic)
     VALUES (?, ?, ?, ?, 'partnership', ?, ?, ?, 'draft', ?)`,
    [
      opportunityId,
      `Match: ${buyer.name} <-> ${supplier.name}`,
      `Shoda: ${buyer.name} <-> ${supplier.name}`,
      `Auto-generated from discovery match. Score ${explanation.total_score}/100. Pending human approval.`,
      buyerId, supplierId, explanation.total_score,
      buyer.is_synthetic || supplier.is_synthetic ? 1 : 0,
    ],
  );

  run(
    `INSERT INTO discovery_saved_matches
       (id, buyer_entity_id, supplier_entity_id, total_score, factors_json,
        missing_info_json, explanation_json, opportunity_id, status, is_synthetic)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending_approval', ?)`,
    [
      matchId, buyerId, supplierId, explanation.total_score, factorsJson,
      JSON.stringify(explanation.missing_information), explanationJson,
      opportunityId, buyer.is_synthetic || supplier.is_synthetic ? 1 : 0,
    ],
  );

  addEvidence({
    id: generateId('ev'),
    subject_entity_id: buyerId,
    object_entity_id: supplierId,
    evidence_type: 'analysis',
    title: `Automated match analysis: ${buyer.name} <-> ${supplier.name} (score ${explanation.total_score})`,
    content_json: explanationJson,
    is_synthetic: buyer.is_synthetic || supplier.is_synthetic ? 1 : 0,
  });

  writeAudit(actor, 'match_saved', 'discovery_saved_matches', matchId, {
    buyer_id: buyerId,
    supplier_id: supplierId,
    score: explanation.total_score,
    opportunity_id: opportunityId,
  });

  return { matchId, opportunityId, score: explanation.total_score };
}
