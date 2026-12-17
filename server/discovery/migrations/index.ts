import { applyMigrations } from '../../core/db';

/**
 * GLOBAL DISCOVERY ENGINE — Module 2 migrations.
 * Adds discovery-specific tables on top of Foundation 1.0 core tables.
 * Reuses: entities, evidence, kg_edges, opportunities, audit_log, approval_requests.
 * No Foundation table is modified or duplicated.
 */

const MIGRATIONS = [
  {
    name: '001_discovery_supplier_capabilities',
    sql: `
      CREATE TABLE IF NOT EXISTS supplier_capabilities (
        id TEXT PRIMARY KEY,
        supplier_entity_id TEXT NOT NULL REFERENCES entities(id),
        name TEXT NOT NULL,
        name_cs TEXT,
        category TEXT NOT NULL,
        description TEXT,
        certifications_json TEXT NOT NULL DEFAULT '[]',
        capacity_estimate TEXT,
        evidence_id TEXT REFERENCES evidence(id),
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS idx_supplier_capabilities_supplier
        ON supplier_capabilities(supplier_entity_id);
      CREATE INDEX IF NOT EXISTS idx_supplier_capabilities_category
        ON supplier_capabilities(category);
    `,
  },
  {
    name: '002_discovery_procurement_needs',
    sql: `
      CREATE TABLE IF NOT EXISTS procurement_needs (
        id TEXT PRIMARY KEY,
        buyer_entity_id TEXT NOT NULL REFERENCES entities(id),
        title TEXT NOT NULL,
        title_cs TEXT,
        category TEXT NOT NULL,
        quantity TEXT,
        required_certifications_json TEXT NOT NULL DEFAULT '[]',
        deadline TEXT,
        evidence_id TEXT REFERENCES evidence(id),
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS idx_procurement_needs_buyer
        ON procurement_needs(buyer_entity_id);
      CREATE INDEX IF NOT EXISTS idx_procurement_needs_category
        ON procurement_needs(category);
    `,
  },
  {
    name: '003_discovery_research_projects',
    sql: `
      CREATE TABLE IF NOT EXISTS research_projects (
        id TEXT PRIMARY KEY,
        institution_entity_id TEXT NOT NULL REFERENCES entities(id),
        title TEXT NOT NULL,
        field TEXT NOT NULL,
        start_year INTEGER,
        end_year INTEGER,
        funding TEXT,
        evidence_id TEXT REFERENCES evidence(id),
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS idx_research_projects_institution
        ON research_projects(institution_entity_id);
    `,
  },
  {
    name: '004_discovery_patents',
    sql: `
      CREATE TABLE IF NOT EXISTS patents (
        id TEXT PRIMARY KEY,
        holder_entity_id TEXT NOT NULL REFERENCES entities(id),
        patent_number TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        technology_category TEXT NOT NULL,
        filing_year INTEGER,
        jurisdiction TEXT,
        evidence_id TEXT REFERENCES evidence(id),
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS idx_patents_holder ON patents(holder_entity_id);
    `,
  },
  {
    name: '005_discovery_saved_matches',
    sql: `
      CREATE TABLE IF NOT EXISTS discovery_saved_matches (
        id TEXT PRIMARY KEY,
        buyer_entity_id TEXT NOT NULL REFERENCES entities(id),
        supplier_entity_id TEXT NOT NULL REFERENCES entities(id),
        total_score REAL NOT NULL,
        factors_json TEXT NOT NULL,
        missing_info_json TEXT NOT NULL DEFAULT '[]',
        explanation_json TEXT NOT NULL,
        opportunity_id TEXT REFERENCES opportunities(id),
        status TEXT NOT NULL DEFAULT 'pending_approval'
          CHECK (status IN ('pending_approval','approved','rejected','archived')),
        is_synthetic INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE(buyer_entity_id, supplier_entity_id)
      );
    `,
  },
];

export function initDiscoverySchema(): void {
  applyMigrations('global_discovery', MIGRATIONS);
}
