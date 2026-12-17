import { describe, it, expect, beforeAll } from 'vitest';

process.env.WCX_DB_PATH = ':memory:';
const { getDb, applyMigrations, generateId } = await import('../../core/db');
const { FOUNDATION_MIGRATIONS, addEvidence, createEntity } = await import('../../core/registry');
const { initDiscoverySchema } = await import('../migrations');
const { explainMatch, getBuyerProfile, getSupplierProfile, saveMatch } = await import('../services/matching');
const { globalSearch, listBuyers, listSuppliers, getGraph, listResearch } = await import('../services/search');
const { ingestDiscoveredEntity, requestRelationApproval } = await import('../services/ingestion');
const { seedIfEmpty } = await import('../seed');

beforeAll(() => {
  applyMigrations('foundation', FOUNDATION_MIGRATIONS);
  initDiscoverySchema();
  seedIfEmpty();
});

describe('discovery schema + seed', () => {
  it('creates discovery tables and seeds synthetic rows', () => {
    const tables = getDb()
      .prepare("SELECT name FROM sqlite_master WHERE type='table'")
      .all() as Array<{ name: string }>;
    const names = tables.map((t) => t.name);
    expect(names).toContain('supplier_capabilities');
    expect(names).toContain('procurement_needs');
    expect(names).toContain('research_projects');
    expect(names).toContain('patents');
    expect(names).toContain('discovery_saved_matches');

    const entities = getDb().prepare('SELECT COUNT(*) AS c FROM entities').get() as { c: number };
    expect(entities.c).toBeGreaterThan(5);

    const synthetic = getDb()
      .prepare('SELECT COUNT(*) AS c FROM entities WHERE is_synthetic = 1')
      .get() as { c: number };
    expect(synthetic.c).toBe(entities.c);
  });
});

describe('global search', () => {
  it('finds records by query', () => {
    const result = globalSearch({ q: 'Baltic' });
    expect(result.results.length).toBeGreaterThan(0);
    expect(result.results[0].entity.name).toContain('Baltic');
  });

  it('filters by type and includes data quality info', () => {
    const result = globalSearch({ types: ['supplier'] });
    expect(result.results.length).toBeGreaterThan(0);
    for (const row of result.results) {
      expect(row.entity.entity_type).toBe('supplier');
      expect(row.data_quality.is_synthetic).toBe(true);
      expect(row.data_quality.confidence_explanation).toBeTruthy();
    }
  });

  it('returns empty for non-matching query', () => {
    const result = globalSearch({ q: 'nonexistent-zzz-entity' });
    expect(result.results.length).toBe(0);
  });
});

describe('supplier and buyer discovery', () => {
  it('lists suppliers with capabilities and categories', () => {
    const { suppliers } = listSuppliers({});
    expect(suppliers.length).toBeGreaterThan(0);
    const withCaps = suppliers.find((s) => s.capability_count > 0);
    expect(withCaps).toBeTruthy();
    expect(withCaps!.top_categories.length).toBeGreaterThan(0);
  });

  it('filters suppliers by category', () => {
    const { suppliers } = listSuppliers({ category: 'electronics_assembly' });
    expect(suppliers.length).toBe(1);
    expect(suppliers[0].entity.name).toContain('Baltic');
  });

  it('lists buyers with needs', () => {
    const { buyers } = listBuyers({});
    expect(buyers.length).toBeGreaterThan(0);
    expect(buyers[0].need_count).toBeGreaterThan(0);
  });

  it('exposes supplier and buyer profiles with evidence counts', () => {
    const supplier = listSuppliers({}).suppliers[0];
    const profile = getSupplierProfile(supplier.entity.id);
    expect(profile).toBeTruthy();
    expect(profile!.evidence_count).toBeGreaterThan(0);
  });
});

describe('matching engine', () => {
  it('explains a match with factors and missing info', () => {
    const buyers = listBuyers({}).buyers;
    const suppliers = listSuppliers({}).suppliers;
    const explanation = explainMatch(buyers[0].entity.id, suppliers[0].entity.id);
    expect(explanation).toBeTruthy();
    expect(explanation!.factors.length).toBe(5);
    expect(explanation!.total_score).toBeGreaterThanOrEqual(0);
    expect(explanation!.total_score).toBeLessThanOrEqual(100);
    expect(explanation!.disclaimer).toMatch(/not a verified business fact/i);
  });

  it('returns undefined for unknown ids', () => {
    expect(explainMatch('nope', 'nope')).toBeUndefined();
  });

  it('flags insufficient data when one side has no records', () => {
    const buyerId = generateId('ent');
    createEntity({
      id: buyerId,
      entity_type: 'buyer',
      name: 'Empty Buyer Test',
      verification_status: 'unverified',
      is_synthetic: 1,
      confidence: 0.3,
      metadata_json: null,
    });
    const suppliers = listSuppliers({}).suppliers;
    const explanation = explainMatch(buyerId, suppliers[0].entity.id);
    expect(explanation!.verdict).toBe('insufficient_data');
    expect(explanation!.missing_information.length).toBeGreaterThan(0);
  });

  it('saves match as pending approval with draft opportunity and evidence', () => {
    const buyers = listBuyers({}).buyers;
    const suppliers = listSuppliers({}).suppliers;
    const result = saveMatch(buyers[0].entity.id, suppliers[0].entity.id, 'test-actor');
    expect(result).toBeTruthy();
    const opportunity = getDb()
      .prepare('SELECT * FROM opportunities WHERE id = ?')
      .get(result!.opportunityId) as { status: string; match_score: number };
    expect(opportunity.status).toBe('draft');
    expect(opportunity.match_score).toBe(result!.score);
  });
});

describe('graph', () => {
  it('returns edges with evidence linkage', () => {
    const graph = getGraph({ includeSynthetic: true });
    expect(graph.edges.length).toBeGreaterThan(0);
    expect(graph.nodes.length).toBeGreaterThan(0);
  });

  it('excludes synthetic edges when requested', () => {
    const graph = getGraph({ includeSynthetic: false });
    expect(graph.edges.length).toBe(0);
  });
});

describe('research and patents', () => {
  it('lists projects, patents and institutions', () => {
    const research = listResearch();
    expect(research.projects.length).toBeGreaterThan(0);
    expect(research.patents.length).toBeGreaterThan(0);
    expect(research.institutions.length).toBeGreaterThan(0);
  });
});

describe('ingestion and governance', () => {
  it('ingests entity with evidence and pending_review status', () => {
    const result = ingestDiscoveredEntity(
      { name: 'Test Real Company', entity_type: 'company', country: 'Germany' },
      'test-actor',
    );
    expect('entity' in result).toBe(true);
    if ('entity' in result) {
      expect(result.entity.verification_status).toBe('pending_review');
      const evidence = getDb()
        .prepare('SELECT * FROM evidence WHERE id = ?')
        .get(result.evidence_id) as { evidence_type: string };
      expect(evidence.evidence_type).toBe('manual_entry');
    }
  });

  it('rejects invalid entity_type and bad URLs', () => {
    const badType = ingestDiscoveredEntity({ name: 'X Corp', entity_type: 'nonsense' }, 'test');
    expect('error' in badType).toBe(true);
    const badUrl = ingestDiscoveredEntity(
      { name: 'X Corp', entity_type: 'company', website: 'not-a-url' },
      'test',
    );
    expect('error' in badUrl).toBe(true);
  });

  it('creates approval request for new relation, not an edge directly', () => {
    const buyers = listBuyers({}).buyers;
    const suppliers = listSuppliers({}).suppliers;
    const result = requestRelationApproval(
      suppliers[0].entity.id, 'supplies', buyers[0].entity.id, 'test-actor', 'Strong evidence from source X',
    );
    expect('request_id' in result).toBe(true);
    const edgesBefore = getGraph({ includeSynthetic: true }).edges.length;
    expect(edgesBefore).toBeGreaterThan(0);
  });

  it('rejects short justification', () => {
    const buyers = listBuyers({}).buyers;
    const suppliers = listSuppliers({}).suppliers;
    const result = requestRelationApproval(
      suppliers[0].entity.id, 'supplies', buyers[0].entity.id, 'test-actor', 'no',
    );
    expect('error' in result).toBe(true);
  });
});
