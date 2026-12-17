/**
 * Global Discovery Engine — frontend API client.
 * Talks to the existing WORLD CORE X Express API (/api/discovery/*).
 * All fetches validate status and shape; errors surface as thrown Error
 * with a readable message for the UI to display.
 */

const API_BASE = import.meta.env.VITE_API_URL ?? '/api/discovery';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as { error?: string };
      if (body?.error) message = body.error;
    } catch {
      // keep default message
    }
    throw new Error(message);
  }
  return (await response.json()) as T;
}

export interface EntityDto {
  id: string;
  entity_type: string;
  name: string;
  name_cs: string | null;
  country: string | null;
  region: string | null;
  industry: string | null;
  industry_cs: string | null;
  description: string | null;
  description_cs: string | null;
  website: string | null;
  verification_status: 'verified' | 'unverified' | 'pending_review' | 'rejected';
  is_synthetic: number;
  confidence: number;
  created_at: string;
  updated_at: string;
}

export interface DataQualityDto {
  source_count: number;
  has_source_url: boolean;
  collected_at: string | null;
  verification_status: string;
  confidence: number;
  confidence_explanation: string;
  is_synthetic: boolean;
}

export interface SearchResultDto {
  entity: EntityDto;
  evidence_count: number;
  relation_count: number;
  data_quality: DataQualityDto;
}

export interface SearchResponseDto {
  total: number;
  results: SearchResultDto[];
}

export const discoveryApi = {
  search(params: {
    q?: string;
    types?: string[];
    countries?: string[];
    verification_status?: string;
    limit?: number;
    offset?: number;
  }): Promise<SearchResponseDto> {
    const search = new URLSearchParams();
    if (params.q) search.set('q', params.q);
    if (params.types?.length) search.set('types', params.types.join(','));
    if (params.countries?.length) search.set('countries', params.countries.join(','));
    if (params.verification_status) search.set('verification_status', params.verification_status);
    if (params.limit) search.set('limit', String(params.limit));
    if (params.offset) search.set('offset', String(params.offset));
    const qs = search.toString();
    return request<SearchResponseDto>(`/search${qs ? `?${qs}` : ''}`);
  },

  suppliers(params: { q?: string; country?: string; category?: string; verification_status?: string } = {}) {
    const search = new URLSearchParams();
    if (params.q) search.set('q', params.q);
    if (params.country) search.set('country', params.country);
    if (params.category) search.set('category', params.category);
    if (params.verification_status) search.set('verification_status', params.verification_status);
    const qs = search.toString();
    return request<import('@/api/types').SupplierListResponseDto>(`/suppliers${qs ? `?${qs}` : ''}`);
  },

  supplierDetail(id: string) {
    return request<import('@/api/types').SupplierDetailDto>(`/suppliers/${encodeURIComponent(id)}`);
  },

  buyers(params: { q?: string; country?: string; category?: string; verification_status?: string } = {}) {
    const search = new URLSearchParams();
    if (params.q) search.set('q', params.q);
    if (params.country) search.set('country', params.country);
    if (params.category) search.set('category', params.category);
    if (params.verification_status) search.set('verification_status', params.verification_status);
    const qs = search.toString();
    return request<import('@/api/types').BuyerListResponseDto>(`/buyers${qs ? `?${qs}` : ''}`);
  },

  buyerDetail(id: string) {
    return request<import('@/api/types').BuyerDetailDto>(`/buyers/${encodeURIComponent(id)}`);
  },

  explainMatch(buyerId: string, supplierId: string) {
    return request<import('@/api/types').MatchExplanationDto>('/matches/explain', {
      method: 'POST',
      body: JSON.stringify({ buyer_id: buyerId, supplier_id: supplierId }),
    });
  },

  saveMatch(buyerId: string, supplierId: string) {
    return request<{ matchId: string; opportunityId: string; score: number }>('/matches', {
      method: 'POST',
      body: JSON.stringify({ buyer_id: buyerId, supplier_id: supplierId }),
    });
  },

  graph(params: { predicates?: string[]; include_synthetic?: boolean } = {}) {
    const search = new URLSearchParams();
    if (params.predicates?.length) search.set('predicates', params.predicates.join(','));
    if (params.include_synthetic) search.set('include_synthetic', 'true');
    const qs = search.toString();
    return request<import('@/api/types').GraphResponseDto>(`/graph${qs ? `?${qs}` : ''}`);
  },

  research() {
    return request<import('@/api/types').ResearchResponseDto>('/research');
  },

  audit() {
    return request<{ entries: Array<{
      id: string; actor: string; action: string; entity_type: string;
      entity_id: string | null; details_json: string; created_at: string;
    }> }>('/audit');
  },

  ingestEntity(data: {
    name: string;
    entity_type: string;
    country?: string;
    industry?: string;
    description?: string;
    website?: string;
    source_url?: string;
    source_name?: string;
  }) {
    return request<{ entity: EntityDto; evidence_id: string }>('/entities', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
};
