import { generateId, run } from '../../core/db';
import {
  addEvidence,
  addKgEdge,
  createEntity,
  listApprovalRequests,
  requestApproval,
  writeAudit,
} from '../../core/registry';
import type { Entity } from '../../core/types';
import type { SaveEntityRequest } from '../types';

/**
 * GLOBAL DISCOVERY ENGINE — Ingestion service.
 *
 * Creating a discovered record ALWAYS:
 *  1. Creates evidence (source URL if provided, or marked as manual entry).
 *  2. Creates the entity with verification_status='pending_review' initially.
 *  3. Writes an audit log entry.
 * Nothing is published externally; that would require an approved
 * human-approval request, which this module never triggers automatically.
 */

const ALLOWED_TYPES = [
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

export function ingestDiscoveredEntity(
  data: SaveEntityRequest,
  actor: string,
): { entity: Entity; evidence_id: string } | { error: string } {
  if (!data.name || data.name.trim().length < 2) {
    return { error: 'Name must be at least 2 characters' };
  }
  if (!ALLOWED_TYPES.includes(data.entity_type)) {
    return { error: `entity_type must be one of: ${ALLOWED_TYPES.join(', ')}` };
  }
  if (data.website && !/^https?:\/\//i.test(data.website)) {
    return { error: 'website must start with http:// or https://' };
  }
  if (data.source_url && !/^https?:\/\//i.test(data.source_url)) {
    return { error: 'source_url must start with http:// or https://' };
  }

  const entityId = generateId('ent');
  const evidenceId = generateId('ev');

  const entity = createEntity({
    id: entityId,
    entity_type: data.entity_type,
    name: data.name.trim(),
    country: data.country ?? null,
    region: data.region ?? null,
    industry: data.industry ?? null,
    description: data.description ?? null,
    website: data.website ?? null,
    verification_status: 'pending_review',
    is_synthetic: 0,
    confidence: data.source_url ? 0.6 : 0.4,
    metadata_json: null,
  });

  addEvidence({
    id: evidenceId,
    subject_entity_id: entityId,
    evidence_type: data.source_url ? 'source_url' : 'manual_entry',
    title: data.source_name ?? `Manual entry for ${data.name}`,
    source_url: data.source_url ?? null,
    source_name: data.source_name ?? null,
    content_json: JSON.stringify({ ingested_by: actor, note: 'ingested via discovery module' }),
    is_synthetic: 0,
  });

  writeAudit(actor, 'entity_ingested', 'entities', entityId, {
    entity_type: data.entity_type,
    name: data.name,
    evidence_id: evidenceId,
    has_source_url: Boolean(data.source_url),
  });

  return { entity, evidence_id: evidenceId };
}

/**
 * Request human approval to connect two entities with a KG edge.
 * The edge is NOT created until the request is approved.
 */
export function requestRelationApproval(
  subjectId: string,
  predicate: string,
  objectId: string,
  actor: string,
  justification: string,
): { request_id: string } | { error: string } {
  const ALLOWED_PREDICATES = [
    'supplies', 'procures_from', 'partner_of', 'invested_in',
    'researched_at', 'patented', 'located_in', 'subsidiary_of',
    'manufactures', 'related_to',
  ];
  if (!ALLOWED_PREDICATES.includes(predicate)) {
    return { error: `predicate must be one of: ${ALLOWED_PREDICATES.join(', ')}` };
  }
  if (!justification || justification.trim().length < 10) {
    return { error: 'Justification must be at least 10 characters' };
  }

  const approval = requestApproval(
    'create_kg_edge',
    { subject_id: subjectId, predicate, object_id: objectId, justification },
    actor,
  );
  writeAudit(actor, 'relation_approval_requested', 'approval_requests', approval.id, {
    subject_id: subjectId, predicate, object_id: objectId,
  });
  return { request_id: approval.id };
}

/**
 * Called after a human APPROVES an approval_request. Only then is the
 * KG edge actually written, and the action is audit-logged.
 */
export function applyApprovedRelation(
  approvalId: string,
  decidedBy: string,
): { edge_id: string } | { error: string } {
  const request = listApprovalRequests().find((r) => r.id === approvalId);
  if (!request || request.status !== 'pending') {
    return { error: 'Approval request not found or already decided' };
  }
  const payload = JSON.parse(request.payload_json) as {
    subject_id: string; predicate: string; object_id: string;
  };
  const edgeId = generateId('edge');
  run(
    `INSERT OR IGNORE INTO kg_edges (id, subject_entity_id, predicate, object_entity_id,
       weight, evidence_id, is_synthetic)
     VALUES (?, ?, ?, ?, 0.7, NULL, 0)`,
    [edgeId, payload.subject_id, payload.predicate, payload.object_id],
  );
  writeAudit(decidedBy, 'kg_edge_created_after_approval', 'kg_edges', edgeId, {
    approval_id: approvalId,
    subject_id: payload.subject_id,
    predicate: payload.predicate,
    object_id: payload.object_id,
  });
  return { edge_id: edgeId };
}
