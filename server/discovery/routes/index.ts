import { Router, type Request, type Response } from 'express';
import { listAuditLog } from '../../core/registry';
import { initDiscoverySchema } from '../migrations';
import { explainMatch, getBuyerProfile, getSupplierProfile, saveMatch } from '../services/matching';
import {
  getBuyerDetail,
  getGraph,
  getSupplierDetail,
  globalSearch,
  listBuyers,
  listResearch,
  listSuppliers,
} from '../services/search';
import { ingestDiscoveredEntity, requestRelationApproval } from '../services/ingestion';

/**
 * GLOBAL DISCOVERY ENGINE — API routes.
 * All routes are mounted under /api/discovery (backward-compatible with the
 * existing WORLD CORE X API; no existing route is modified).
 */

const router = Router();

// Initialize schema at module load (idempotent).
initDiscoverySchema();

function handle(fn: (req: Request, res: Response) => void | Promise<void>) {
  return (req: Request, res: Response) => {
    Promise.resolve(fn(req, res)).catch((err: unknown) => {
      const message = err instanceof Error ? err.message : 'Internal server error';
      res.status(500).json({ error: message });
    });
  };
}

// ------------------------------------------------------------ Global search

router.get('/search', handle((req, res) => {
  const types = typeof req.query.types === 'string' ? req.query.types.split(',').filter(Boolean) : undefined;
  const countries = typeof req.query.countries === 'string' ? req.query.countries.split(',').filter(Boolean) : undefined;
  const industries = typeof req.query.industries === 'string' ? req.query.industries.split(',').filter(Boolean) : undefined;
  const limitRaw = Number(req.query.limit ?? 50);
  const offsetRaw = Number(req.query.offset ?? 0);
  const result = globalSearch({
    q: typeof req.query.q === 'string' ? req.query.q : undefined,
    types,
    countries,
    industries,
    region: typeof req.query.region === 'string' ? req.query.region : undefined,
    verification_status: typeof req.query.verification_status === 'string' ? req.query.verification_status : undefined,
    limit: Number.isFinite(limitRaw) ? limitRaw : 50,
    offset: Number.isFinite(offsetRaw) ? offsetRaw : 0,
  });
  res.json(result);
}));

// --------------------------------------------------------------- Suppliers

router.get('/suppliers', handle((req, res) => {
  res.json(listSuppliers({
    q: typeof req.query.q === 'string' ? req.query.q : undefined,
    country: typeof req.query.country === 'string' ? req.query.country : undefined,
    industry: typeof req.query.industry === 'string' ? req.query.industry : undefined,
    verification_status: typeof req.query.verification_status === 'string' ? req.query.verification_status : undefined,
    category: typeof req.query.category === 'string' ? req.query.category : undefined,
  }));
}));

router.get('/suppliers/:id', handle((req, res) => {
  const detail = getSupplierDetail(req.params.id);
  if (!detail) {
    res.status(404).json({ error: 'Supplier not found' });
    return;
  }
  res.json(detail);
}));

// ----------------------------------------------------------------- Buyers

router.get('/buyers', handle((req, res) => {
  res.json(listBuyers({
    q: typeof req.query.q === 'string' ? req.query.q : undefined,
    country: typeof req.query.country === 'string' ? req.query.country : undefined,
    industry: typeof req.query.industry === 'string' ? req.query.industry : undefined,
    verification_status: typeof req.query.verification_status === 'string' ? req.query.verification_status : undefined,
    category: typeof req.query.category === 'string' ? req.query.category : undefined,
  }));
}));

router.get('/buyers/:id', handle((req, res) => {
  const detail = getBuyerDetail(req.params.id);
  if (!detail) {
    res.status(404).json({ error: 'Buyer not found' });
    return;
  }
  res.json(detail);
}));

// ---------------------------------------------------------------- Matching

router.post('/matches/explain', handle((req, res) => {
  const { buyer_id, supplier_id } = req.body as { buyer_id?: string; supplier_id?: string };
  if (!buyer_id || !supplier_id) {
    res.status(400).json({ error: 'buyer_id and supplier_id are required' });
    return;
  }
  const explanation = explainMatch(buyer_id, supplier_id);
  if (!explanation) {
    res.status(404).json({ error: 'Buyer or supplier not found' });
    return;
  }
  res.json(explanation);
}));

router.post('/matches', handle((req, res) => {
  const { buyer_id, supplier_id } = req.body as { buyer_id?: string; supplier_id?: string };
  if (!buyer_id || !supplier_id) {
    res.status(400).json({ error: 'buyer_id and supplier_id are required' });
    return;
  }
  const actor = typeof req.headers['x-actor'] === 'string' ? req.headers['x-actor'] : 'discovery-ui';
  const saved = saveMatch(buyer_id, supplier_id, actor);
  if (!saved) {
    res.status(404).json({ error: 'Buyer or supplier not found, or match could not be computed' });
    return;
  }
  res.status(201).json(saved);
}));

// ------------------------------------------------------------------- Graph

router.get('/graph', handle((req, res) => {
  const predicates = typeof req.query.predicates === 'string' ? req.query.predicates.split(',').filter(Boolean) : undefined;
  const entityTypes = typeof req.query.entity_types === 'string' ? req.query.entity_types.split(',').filter(Boolean) : undefined;
  res.json(getGraph({
    predicates,
    entityTypes,
    country: typeof req.query.country === 'string' ? req.query.country : undefined,
    includeSynthetic: req.query.include_synthetic === 'true',
  }));
}));

// ------------------------------------------------- Research and patents

router.get('/research', handle((_req, res) => {
  res.json(listResearch());
}));

// ------------------------------------------------- Ingestion (audited)

router.post('/entities', handle((req, res) => {
  const data = req.body as Record<string, unknown>;
  const actor = typeof req.headers['x-actor'] === 'string' ? req.headers['x-actor'] : 'discovery-ui';
  const result = ingestDiscoveredEntity(data as never, actor);
  if ('error' in result) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.status(201).json(result);
}));

router.post('/relations/request', handle((req, res) => {
  const { subject_id, predicate, object_id, justification } = req.body as Record<string, string>;
  if (!subject_id || !predicate || !object_id || !justification) {
    res.status(400).json({ error: 'subject_id, predicate, object_id and justification are required' });
    return;
  }
  const actor = typeof req.headers['x-actor'] === 'string' ? req.headers['x-actor'] : 'discovery-ui';
  const result = requestRelationApproval(subject_id, predicate, object_id, actor, justification);
  if ('error' in result) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.status(202).json(result);
}));

// ------------------------------------------------ Governance & data quality

router.get('/audit', handle((_req, res) => {
  res.json({ entries: listAuditLog(200) });
}));

router.get('/health', handle((_req, res) => {
  res.json({ module: 'global-discovery', status: 'ok' });
}));

export default router;
