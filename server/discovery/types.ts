import type { Entity } from '../core/types';

/**
 * Shared API types between server and client for the Global Discovery Engine.
 */

export interface DiscoverySearchFilters {
  q?: string;
  types?: string[];
  countries?: string[];
  industries?: string[];
  verification_status?: string;
  region?: string;
  limit?: number;
  offset?: number;
}

export interface DiscoverySearchResult {
  entity: Entity;
  evidence_count: number;
  relation_count: number;
  data_quality: DataQualityInfo;
}

export interface DataQualityInfo {
  source_count: number;
  has_source_url: boolean;
  collected_at: string | null;
  verification_status: string;
  confidence: number;
  confidence_explanation: string;
  is_synthetic: boolean;
}

export interface SearchResponse {
  total: number;
  results: DiscoverySearchResult[];
}

export interface SupplierListResponse {
  total: number;
  suppliers: SupplierSummary[];
}

export interface SupplierSummary {
  entity: Entity;
  capability_count: number;
  top_categories: string[];
  evidence_count: number;
}

export interface SupplierDetail {
  entity: Entity;
  capabilities: SupplierCapability[];
  evidence: EvidenceSummary[];
  relations: RelationSummary[];
}

export interface SupplierCapability {
  id: string;
  name: string;
  name_cs: string | null;
  category: string;
  description: string | null;
  certifications: string[];
  capacity_estimate: string | null;
  evidence_id: string | null;
}

export interface EvidenceSummary {
  id: string;
  evidence_type: string;
  title: string;
  source_url: string | null;
  source_name: string | null;
  collected_at: string;
  is_synthetic: boolean;
}

export interface RelationSummary {
  edge_id: string;
  predicate: string;
  direction: 'outgoing' | 'incoming';
  other_entity_id: string;
  other_entity_name: string;
  other_entity_type: string;
  weight: number;
  evidence_id: string | null;
  is_synthetic: boolean;
}

export interface BuyerListResponse {
  total: number;
  buyers: BuyerSummary[];
}

export interface BuyerSummary {
  entity: Entity;
  need_count: number;
  top_categories: string[];
  evidence_count: number;
}

export interface BuyerDetail {
  entity: Entity;
  needs: ProcurementNeedSummary[];
  evidence: EvidenceSummary[];
  relations: RelationSummary[];
}

export interface ProcurementNeedSummary {
  id: string;
  title: string;
  title_cs: string | null;
  category: string;
  quantity: string | null;
  required_certifications: string[];
  deadline: string | null;
  evidence_id: string | null;
}

export interface MatchFactorDetail {
  factor: string;
  factor_cs: string;
  weight: number;
  score: number;
  detail: string;
  detail_cs: string;
}

export interface MatchExplanationResult {
  buyer_id: string;
  supplier_id: string;
  total_score: number;
  verdict: 'strong' | 'moderate' | 'weak' | 'insufficient_data';
  factors: MatchFactorDetail[];
  missing_information: string[];
  missing_information_cs: string[];
  evidence_ids: string[];
  disclaimer: string;
  disclaimer_cs: string;
}

export interface MatchExplanationRequest {
  buyer_id: string;
  supplier_id: string;
}

export interface SaveMatchRequest {
  buyer_id: string;
  supplier_id: string;
}

export interface SavedMatch {
  id: string;
  buyer_entity_id: string;
  supplier_entity_id: string;
  total_score: number;
  status: string;
  opportunity_id: string | null;
  created_at: string;
}

export interface GraphResponse {
  nodes: GraphNode[];
  edges: GraphEdgeSummary[];
}

export interface GraphNode {
  id: string;
  label: string;
  entity_type: string;
  country: string | null;
  verification_status: string;
  is_synthetic: boolean;
}

export interface GraphEdgeSummary {
  id: string;
  subject: string;
  predicate: string;
  object: string;
  weight: number;
  evidence_id: string | null;
  is_synthetic: boolean;
}

export interface ResearchListResponse {
  projects: ResearchProjectSummary[];
  patents: PatentSummary[];
  institutions: Entity[];
}

export interface ResearchProjectSummary {
  id: string;
  title: string;
  field: string;
  institution_name: string;
  institution_entity_id: string;
  start_year: number | null;
  end_year: number | null;
  funding: string | null;
  evidence_id: string;
}

export interface PatentSummary {
  id: string;
  patent_number: string;
  title: string;
  technology_category: string;
  filing_year: number | null;
  jurisdiction: string | null;
  holder_entity_id: string;
  holder_name: string;
  evidence_id: string;
}

export interface SaveEntityRequest {
  name: string;
  entity_type: string;
  country?: string;
  region?: string;
  industry?: string;
  description?: string;
  website?: string;
  source_url?: string;
  source_name?: string;
}

export interface ApiError {
  error: string;
}
