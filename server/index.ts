import express from 'express';
import cors from 'cors';
import { getDb, applyMigrations } from './core/db';
import { FOUNDATION_MIGRATIONS } from './core/registry';
import discoveryRouter from './discovery/routes';
import { seedIfEmpty } from './discovery/seed';

/**
 * WORLD CORE X — Express server (Foundation 1.0 + Global Discovery Engine).
 *
 * In an existing Foundation 1.0 deployment this file maps to the existing
 * server entry; the Discovery module is added with ONE line:
 *   app.use('/api/discovery', discoveryRouter);
 * Existing endpoints remain untouched and backward compatible.
 */

const app = express();
const PORT = Number(process.env.PORT ?? 3001);

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Bootstrap Foundation 1.0 core schema (idempotent).
applyMigrations('foundation', FOUNDATION_MIGRATIONS);

// Existing Foundation API surface (kept backward compatible).
const foundationApi = express.Router();

foundationApi.get('/entities', (_req, res) => {
  const rows = getDb().prepare('SELECT * FROM entities').all();
  res.json({ entities: rows });
});

foundationApi.get('/opportunities', (_req, res) => {
  const rows = getDb().prepare('SELECT * FROM opportunities ORDER BY created_at DESC').all();
  res.json({ opportunities: rows });
});

foundationApi.get('/audit', (_req, res) => {
  const rows = getDb()
    .prepare('SELECT * FROM audit_log ORDER BY created_at DESC LIMIT 200')
    .all();
  res.json({ entries: rows });
});

app.use('/api', foundationApi);

// NEW: Global Discovery Engine (Module 2) — mounted alongside, no overwrite.
app.use('/api/discovery', discoveryRouter);

seedIfEmpty();

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`WORLD CORE X API listening on http://localhost:${PORT}`);
});

export default app;
