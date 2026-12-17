/**
 * WORLD CORE X — Foundation 1.0 core types.
 * These types are shared across all Foundation modules.
 * (Recreated here so the Global Discovery Engine module is self-contained;
 * if your Foundation 1.0 repository already ships this file, keep yours and
 * only port the GlobalDiscovery* types from this module.)
 */

export interface Entity {
  id: string;
  entity_type: string; // company | product | technology | investor | research_institution | patent | opportunity | buyer | supplier
  name: string;
  name_cs?: string | null;
  country?: string | null;
  region?: string | null;
  industry?: string | null;
  industry_cs?: string | null;
  description?: string | null;
  description_cs?: string | null;
  website?: string | null;
  verification_status: 'verified' | 'unverified' | 'pending_review' | 'rejected';
  is_synthetic: 0 | 1;
  confidence: number; // 0..1
  metadata_json?: string | null;
  created_at: string;
  updated_at: string;
}

export interface EvidenceRecord {
  id: string;
  subject_entity_id: string | null;
  object_entity_id?: string | null;
  evidence_type: string; // source_url | registry_extract | manual_entry | synthetic_demo | analysis
  title: string;
  source_url?: string | null;
  source_name?: string | null;
  content_json?: string | null;
  collected_at: string;
  is_synthetic: 0 | 1;
}

export interface KnowledgeGraphEdge {
  id: string;
  subject_entity_id: string;
  predicate: string; // supplies | procures_from | partner_of | invested_in | researched_at | patented | located_in | subsidiary_of | manufactures | related_to
  object_entity_id: string;
  weight: number; // 0..1
  evidence_id: string | null;
  is_synthetic: 0 | 1;
  created_at: string;
}

export interface Opportunity {
  id: string;
  title: string;
  title_cs?: string | null;
  description?: string | null;
  opportunity_type: string; // supply | demand | partnership | investment | research
  entity_a_id: string | null;
  entity_b_id: string | null;
  match_score: number | null;
  status: 'draft' | 'pending_approval' | 'approved' | 'rejected' | 'archived';
  is_synthetic: 0 | 1;
  created_at: string;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details_json: string;
  created_at: string;
}

export interface HumanApprovalRequest {
  id: string;
  request_type: string;
  payload_json: string;
  requested_by: string;
  status: 'pending' | 'approved' | 'rejected';
  decided_by?: string | null;
  decided_at?: string | null;
  created_at: string;
}

/** Global Discovery Engine module-specific types */

export type DiscoveryRecordType =
  | 'company'
  | 'product'
  | 'service'
  | 'technology'
  | 'investor'
  | 'research_institution'
  | 'patent'
  | 'business_opportunity';

export interface SupplierProfile {
  entity_id: string;
  name: string;
  country: string | null;
  region: string | null;
  industry: string | null;
  verification_status: Entity['verification_status'];
  is_synthetic: boolean;
  confidence: number;
  products: DiscoveryProductCapability[];
  evidence_count: number;
}

export interface DiscoveryProductCapability {
  id: string;
  name: string;
  category: string;
  description: string | null;
  certifications: string[];
  capacity_estimate: string | null;
}

export interface BuyerProfile {
  entity_id: string;
  name: string;
  country: string | null;
  region: string | null;
  industry: string | null;
  verification_status: Entity['verification_status'];
  is_synthetic: boolean;
  confidence: number;
  procurement_needs: ProcurementNeed[];
  evidence_count: number;
}

export interface ProcurementNeed {
  id: string;
  title: string;
  category: string;
  quantity: string | null;
  required_certifications: string[];
  deadline: string | null;
}

export interface MatchFactor {
  factor: string;
  weight: number;
  score: number;
  detail: string;
}

export interface MatchExplanation {
  buyer_id: string;
  supplier_id: string;
  total_score: number; // 0..100
  verdict: 'strong' | 'moderate' | 'weak' | 'insufficient_data';
  factors: MatchFactor[];
  missing_information: string[];
  evidence_ids: string[];
  disclaimer: string;
}

export interface ResearchProject {
  id: string;
  entity_id: string;
  title: string;
  field: string;
  institution_name: string;
  start_year: number | null;
  end_year: number | null;
  funding: string | null;
  evidence_id: string;
}

export interface PatentRecord {
  id: string;
  entity_id: string;
  patent_number: string;
  title: string;
  technology_category: string;
  filing_year: number | null;
  jurisdiction: string | null;
  evidence_id: string;
}
