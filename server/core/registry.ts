import { generateId, query, queryOne, run } from './db';
import type {
  AuditLogEntry,
  Entity,
  EvidenceRecord,
  HumanApprovalRequest,
  KnowledgeGraphEdge,
  Opportunity,
} from './types';

/**
 * WORLD CORE X — Foundation 1.0 core registries.
 * The Discovery module REUSES these functions; it never bypasses them.
 */

// ---------------------------------------------------------------- Migrations

export const FOUNDATION_MIGRATIONS = [
  {
    name: '001_foundation_core',
    sql: `
      CREATE TABLE IF NOT EXISTS entities (
        id TEXT PRIMARY KEY,
        entity_type TEXT NOT NULL,
        name TEXT NOT NULL,
        name_cs TEXT,
        country TEXT,
        region TEXT,
        industry TEXT,
        industry_cs TEXT,
        description TEXT,
        description_cs TEXT,
        website TEXT,
        verification_status TEXT NOT NULL DEFAULT 'unverified'
          CHECK (verification_status IN ('verified','unverified','pending_review','rejected')),
        is_synthetic INTEGER NOT NULL DEFAULT 0,
        confidence REAL NOT NULL DEFAULT 0.5,
        metadata_json TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS idx_entities_type ON entities(entity_type);
      CREATE INDEX IF NOT EXISTS idx_entities_country ON entities(country);
      CREATE INDEX IF NOT EXISTS idx_entities_industry ON entities(industry);

      CREATE TABLE IF NOT EXISTS evidence (
        id TEXT PRIMARY KEY,
        subject_entity_id TEXT REFERENCES entities(id),
        object_entity_id TEXT REFERENCES entities(id),
        evidence_type TEXT NOT NULL,
        title TEXT NOT NULL,
        source_url TEXT,
        source_name TEXT,
        content_json TEXT,
        collected_at TEXT NOT NULL DEFAULT (datetime('now')),
        is_synthetic INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_evidence_subject ON evidence(subject_entity_id);

      CREATE TABLE IF NOT EXISTS kg_edges (
        id TEXT PRIMARY KEY,
        subject_entity_id TEXT NOT NULL REFERENCES entities(id),
        predicate TEXT NOT NULL,
        object_entity_id TEXT NOT NULL REFERENCES entities(id),
        weight REAL NOT NULL DEFAULT 0.5,
        evidence_id TEXT REFERENCES evidence(id),
        is_synthetic INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE(subject_entity_id, predicate, object_entity_id)
      );
      CREATE INDEX IF NOT EXISTS idx_kg_subject ON kg_edges(subject_entity_id);
      CREATE INDEX IF NOT EXISTS idx_kg_object ON kg_edges(object_entity_id);

      CREATE TABLE IF NOT EXISTS opportunities (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        title_cs TEXT,
        description TEXT,
        opportunity_type TEXT NOT NULL,
        entity_a_id TEXT REFERENCES entities(id),
        entity_b_id TEXT REFERENCES entities(id),
        match_score REAL,
        status TEXT NOT NULL DEFAULT 'draft'
          CHECK (status IN ('draft','pending_approval','approved','rejected','archived')),
        is_synthetic INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS audit_log (
        id TEXT PRIMARY KEY,
        actor TEXT NOT NULL,
        action TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT,
        details_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS approval_requests (
        id TEXT PRIMARY KEY,
        request_type TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        requested_by TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending','approved','rejected')),
        decided_by TEXT,
        decided_at TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `,
  },
];

// ------------------------------------------------------------------ Registry

export function createEntity(
  data: Omit<Entity, 'created_at' | 'updated_at'>,
): Entity {
  run(
    `INSERT INTO entities (id, entity_type, name, name_cs, country, region, industry,
       industry_cs, description, description_cs, website, verification_status,
       is_synthetic, confidence, metadata_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.id, data.entity_type, data.name, data.name_cs ?? null, data.country ?? null,
      data.region ?? null, data.industry ?? null, data.industry_cs ?? null,
      data.description ?? null, data.description_cs ?? null, data.website ?? null,
      data.verification_status, data.is_synthetic, data.confidence,
      data.metadata_json ?? null,
    ],
  );
  return getEntity(data.id)!;
}

export function getEntity(id: string): Entity | undefined {
  return queryOne<Entity>('SELECT * FROM entities WHERE id = ?', [id]);
}

export function listEntities(type?: string): Entity[] {
  if (type) return query<Entity>('SELECT * FROM entities WHERE entity_type = ?', [type]);
  return query<Entity>('SELECT * FROM entities');
}

// ------------------------------------------------------------------ Evidence

export function addEvidence(
  data: Omit<EvidenceRecord, 'collected_at'> & { collected_at?: string },
): EvidenceRecord {
  run(
    `INSERT INTO evidence (id, subject_entity_id, object_entity_id, evidence_type,
       title, source_url, source_name, content_json, is_synthetic)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.id, data.subject_entity_id ?? null, data.object_entity_id ?? null,
      data.evidence_type, data.title, data.source_url ?? null,
      data.source_name ?? null, data.content_json ?? null, data.is_synthetic,
    ],
  );
  return getEvidence(data.id)!;
}

export function getEvidence(id: string): EvidenceRecord | undefined {
  return queryOne<EvidenceRecord>('SELECT * FROM evidence WHERE id = ?', [id]);
}

export function listEvidenceForEntity(entityId: string): EvidenceRecord[] {
  return query<EvidenceRecord>(
    `SELECT * FROM evidence
      WHERE subject_entity_id = ? OR object_entity_id = ?
      ORDER BY collected_at DESC`,
    [entityId, entityId],
  );
}

// ------------------------------------------------------------ Knowledge graph

export function addKgEdge(
  data: Pick<KnowledgeGraphEdge, 'subject_entity_id' | 'predicate' | 'object_entity_id'> &
    Partial<KnowledgeGraphEdge>,
): KnowledgeGraphEdge {
  const id = data.id ?? generateId('edge');
  run(
    `INSERT OR IGNORE INTO kg_edges (id, subject_entity_id, predicate, object_entity_id,
       weight, evidence_id, is_synthetic)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      id, data.subject_entity_id, data.predicate, data.object_entity_id,
      data.weight ?? 0.5, data.evidence_id ?? null, data.is_synthetic ?? 0,
    ],
  );
  return getKgEdge(id);
}

export function getKgEdge(id: string): KnowledgeGraphEdge {
  return queryOne<KnowledgeGraphEdge>('SELECT * FROM kg_edges WHERE id = ?', [id])!;
}

export function listKgEdges(): KnowledgeGraphEdge[] {
  return query<KnowledgeGraphEdge>('SELECT * FROM kg_edges');
}

// -------------------------------------------------------------- Opportunities

export function createOpportunity(
  data: Omit<Opportunity, 'created_at'>,
): Opportunity {
  run(
    `INSERT INTO opportunities (id, title, title_cs, description, opportunity_type,
       entity_a_id, entity_b_id, match_score, status, is_synthetic)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.id, data.title, data.title_cs ?? null, data.description ?? null,
      data.opportunity_type, data.entity_a_id ?? null, data.entity_b_id ?? null,
      data.match_score ?? null, data.status, data.is_synthetic,
    ],
  );
  return getOpportunity(data.id)!;
}

export function getOpportunity(id: string): Opportunity | undefined {
  return queryOne<Opportunity>('SELECT * FROM opportunities WHERE id = ?', [id]);
}

export function listOpportunities(): Opportunity[] {
  return query<Opportunity>('SELECT * FROM opportunities ORDER BY created_at DESC');
}

// ----------------------------------------------------------------- Audit log

export function writeAudit(
  actor: string,
  action: string,
  entityType: string,
  entityId: string | null,
  details: Record<string, unknown>,
): void {
  run(
    `INSERT INTO audit_log (id, actor, action, entity_type, entity_id, details_json)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [generateId('aud'), actor, action, entityType, entityId, JSON.stringify(details)],
  );
}

export function listAuditLog(limit = 100): AuditLogEntry[] {
  return query<AuditLogEntry>(
    `SELECT * FROM audit_log ORDER BY created_at DESC, id DESC LIMIT ?`,
    [limit],
  );
}

// ----------------------------------------------------------- Human approvals

export function requestApproval(
  requestType: string,
  payload: Record<string, unknown>,
  requestedBy: string,
): HumanApprovalRequest {
  const id = generateId('apr');
  run(
    `INSERT INTO approval_requests (id, request_type, payload_json, requested_by)
     VALUES (?, ?, ?, ?)`,
    [id, requestType, JSON.stringify(payload), requestedBy],
  );
  return getApprovalRequest(id)!;
}

export function decideApproval(
  id: string,
  decision: 'approved' | 'rejected',
  decidedBy: string,
): HumanApprovalRequest | undefined {
  run(
    `UPDATE approval_requests SET status = ?, decided_by = ?, decided_at = datetime('now')
      WHERE id = ? AND status = 'pending'`,
    [decision, decidedBy, id],
  );
  return getApprovalRequest(id);
}

export function getApprovalRequest(id: string): HumanApprovalRequest | undefined {
  return queryOne<HumanApprovalRequest>(
    'SELECT * FROM approval_requests WHERE id = ?',
    [id],
  );
}

export function listApprovalRequests(status?: string): HumanApprovalRequest[] {
  if (status) {
    return query<HumanApprovalRequest>(
      'SELECT * FROM approval_requests WHERE status = ? ORDER BY created_at DESC',
      [status],
    );
  }
  return query<HumanApprovalRequest>(
    'SELECT * FROM approval_requests ORDER BY created_at DESC',
  );
}
