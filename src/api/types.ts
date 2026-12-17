/** Shared DTO types for the frontend (mirrors server/discovery/types.ts). */

import type { EntityDto } from './discovery';

export interface SupplierCapabilityDto {
  id: string;
  name: string;
  name_cs: string | null;
  category: string;
  description: string | null;
  certifications: string[];
  capacity_estimate: string | null;
  evidence_id: string | null;
}

export interface EvidenceSummaryDto {
  id: string;
  evidence_type: string;
  title: string;
  source_url: string | null;
  source_name: string | null;
  collected_at: string;
  is_synthetic: boolean;
}

export interface RelationSummaryDto {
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

export interface SupplierSummaryDto {
  entity: EntityDto;
  capability_count: number;
  top_categories: string[];
  evidence_count: number;
}

export interface SupplierListResponseDto {
  total: number;
  suppliers: SupplierSummaryDto[];
}

export interface SupplierDetailDto {
  entity: EntityDto;
  capabilities: SupplierCapabilityDto[];
  evidence: EvidenceSummaryDto[];
  relations: RelationSummaryDto[];
}

export interface ProcurementNeedDto {
  id: string;
  title: string;
  title_cs: string | null;
  category: string;
  quantity: string | null;
  required_certifications: string[];
  deadline: string | null;
  evidence_id: string | null;
}

export interface BuyerSummaryDto {
  entity: EntityDto;
  need_count: number;
  top_categories: string[];
  evidence_count: number;
}

export interface BuyerListResponseDto {
  total: number;
  buyers: BuyerSummaryDto[];
}

export interface BuyerDetailDto {
  entity: EntityDto;
  needs: ProcurementNeedDto[];
  evidence: EvidenceSummaryDto[];
  relations: RelationSummaryDto[];
}

export interface MatchFactorDto {
  factor: string;
  factor_cs: string;
  weight: number;
  score: number;
  detail: string;
  detail_cs: string;
}

export interface MatchExplanationDto {
  buyer_id: string;
  supplier_id: string;
  total_score: number;
  verdict: 'strong' | 'moderate' | 'weak' | 'insufficient_data';
  factors: MatchFactorDto[];
  missing_information: string[];
  missing_information_cs: string[];
  evidence_ids: string[];
  disclaimer: string;
  disclaimer_cs: string;
}

export interface GraphNodeDto {
  id: string;
  label: string;
  entity_type: string;
  country: string | null;
  verification_status: string;
  is_synthetic: boolean;
}

export interface GraphEdgeDto {
  id: string;
  subject: string;
  predicate: string;
  object: string;
  weight: number;
  evidence_id: string | null;
  is_synthetic: boolean;
}

export interface GraphResponseDto {
  nodes: GraphNodeDto[];
  edges: GraphEdgeDto[];
}

export interface ResearchProjectDto {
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

export interface PatentDto {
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

export interface ResearchResponseDto {
  projects: ResearchProjectDto[];
  patents: PatentDto[];
  institutions: EntityDto[];
}
