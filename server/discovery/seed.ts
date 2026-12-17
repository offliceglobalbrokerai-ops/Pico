import { getDb, generateId } from '../core/db';
import { addEvidence, addKgEdge, createEntity } from '../core/registry';

/**
 * GLOBAL DISCOVERY ENGINE — Synthetic demo seed.
 * Every seeded row is marked is_synthetic=1 and carries evidence records of
 * type 'synthetic_demo'. This is clearly surfaced in the UI.
 * The seed only runs when the database is empty (first boot).
 */

interface SeedSupplier {
  name: string;
  name_cs: string;
  country: string;
  region: string;
  industry: string;
  capabilities: Array<{ name: string; category: string; certifications: string[]; capacity: string }>;
}

const SUPPLIERS: SeedSupplier[] = [
  {
    name: 'Moravia Precision Components s.r.o.',
    name_cs: 'Moravia Precision Components s.r.o.',
    country: 'Czech Republic', region: 'Central Europe', industry: 'Precision engineering',
    capabilities: [
      { name: 'CNC machining of aluminium housings', category: 'precision_machining', certifications: ['ISO 9001', 'ISO 14001'], capacity: '50000 units/month' },
      { name: 'Sheet metal forming', category: 'metal_forming', certifications: ['ISO 9001'], capacity: '20000 units/month' },
    ],
  },
  {
    name: 'Baltic Electronics OY',
    name_cs: 'Baltic Electronics OY',
    country: 'Finland', region: 'Nordic', industry: 'Electronics',
    capabilities: [
      { name: 'PCB assembly (SMT)', category: 'electronics_assembly', certifications: ['ISO 9001', 'IPC-A-610'], capacity: '120000 boards/month' },
      { name: 'Firmware development', category: 'embedded_software', certifications: [], capacity: '4 concurrent projects' },
    ],
  },
  {
    name: 'Lyon Composites SA',
    name_cs: 'Lyon Composites SA',
    country: 'France', region: 'Western Europe', industry: 'Advanced materials',
    capabilities: [
      { name: 'Carbon fibre lamination', category: 'composite_materials', certifications: ['ISO 9001', 'AS9100'], capacity: '3000 panels/month' },
    ],
  },
  {
    name: 'Kraków Industrial Automation Sp. z o.o.',
    name_cs: 'Kraków Industrial Automation Sp. z o.o.',
    country: 'Poland', region: 'Central Europe', industry: 'Industrial automation',
    capabilities: [
      { name: 'Robotic cell integration', category: 'automation_systems', certifications: ['ISO 10218'], capacity: '12 cells/quarter' },
      { name: 'PLC programming', category: 'embedded_software', certifications: ['ISO 9001'], capacity: '8 concurrent projects' },
    ],
  },
  {
    name: 'Iberia Green Packaging S.L.',
    name_cs: 'Iberia Green Packaging S.L.',
    country: 'Spain', region: 'Southern Europe', industry: 'Packaging',
    capabilities: [
      { name: 'Compostable packaging film', category: 'packaging_materials', certifications: ['EN 13432', 'ISO 9001'], capacity: '400 tons/month' },
    ],
  },
];

interface SeedBuyer {
  name: string;
  country: string;
  region: string;
  industry: string;
  needs: Array<{ title: string; category: string; quantity: string; certs: string[] }>;
}

const BUYERS: SeedBuyer[] = [
  {
    name: 'Nordic EV Systems AB',
    country: 'Sweden', region: 'Nordic', industry: 'Automotive',
    needs: [
      { title: 'Aluminium battery housings (Q3 delivery)', category: 'precision_machining', quantity: '40000 units', certs: ['ISO 9001', 'ISO 14001'] },
      { title: 'Battery management PCB assembly', category: 'electronics_assembly', quantity: '80000 boards', certs: ['IPC-A-610'] },
    ],
  },
  {
    name: 'Airbus Structures Hamburg',
    country: 'Germany', region: 'Western Europe', industry: 'Aerospace',
    needs: [
      { title: 'Carbon fibre interior panels', category: 'composite_materials', quantity: '2000 panels', certs: ['AS9100'] },
    ],
  },
  {
    name: 'Praha Smart Manufacturing a.s.',
    country: 'Czech Republic', region: 'Central Europe', industry: 'Manufacturing',
    needs: [
      { title: 'Robotic welding cells for new line', category: 'automation_systems', quantity: '3 cells', certs: ['ISO 10218'] },
      { title: 'Compostable packaging for product line', category: 'packaging_materials', quantity: '50 tons', certs: ['EN 13432'] },
    ],
  },
];

const INSTITUTIONS = [
  { name: 'Brno University of Technology', country: 'Czech Republic', field: 'Materials science' },
  { name: 'Aalto University', country: 'Finland', field: 'Embedded systems' },
  { name: 'Fraunhofer IPA', country: 'Germany', field: 'Manufacturing engineering' },
];

const PATENTS = [
  { number: 'EP3123456', title: 'Method for thermally stabilised CNC fixtures', holder: 0, category: 'precision_machining', year: 2021, jurisdiction: 'EP' },
  { number: 'FI20221A', title: 'Modular SMT conveyor inspection system', holder: 1, category: 'electronics_assembly', year: 2022, jurisdiction: 'FI' },
  { number: 'FR2024012', title: 'Resin infusion process for recycled carbon fibre', holder: 2, category: 'composite_materials', year: 2023, jurisdiction: 'FR' },
];

const PROJECTS = [
  { title: 'Recycled carbon fibre for automotive structures', institution: 2, field: 'Materials science', start: 2022, end: 2025, funding: 'EU Horizon — €2.4M' },
  { title: 'Digital twin of robotic assembly cells', institution: 0, field: 'Manufacturing engineering', start: 2023, end: 2026, funding: 'TA ČR — €0.8M' },
  { title: 'Low-power firmware architectures for EV control', institution: 1, field: 'Embedded systems', start: 2021, end: 2024, funding: 'Business Finland — €1.1M' },
];

export function seedIfEmpty(): void {
  const db = getDb();
  const row = db.prepare('SELECT COUNT(*) AS count FROM entities').get() as { count: number };
  if (row.count > 0) return;

  const supplierIds: string[] = [];
  SUPPLIERS.forEach((supplier) => {
    const id = generateId('ent');
    supplierIds.push(id);
    const evidenceId = generateId('ev');
    createEntity({
      id,
      entity_type: 'supplier',
      name: supplier.name,
      name_cs: supplier.name_cs,
      country: supplier.country,
      region: supplier.region,
      industry: supplier.industry,
      industry_cs: supplier.industry,
      description: `Synthetic demo supplier profile for ${supplier.industry}.`,
      description_cs: `Syntetický demo profil dodavatele pro odvětví ${supplier.industry}.`,
      website: null,
      verification_status: 'verified',
      is_synthetic: 1,
      confidence: 0.85,
      metadata_json: null,
    });
    addEvidence({
      id: evidenceId,
      subject_entity_id: id,
      evidence_type: 'synthetic_demo',
      title: `Synthetic demo evidence for ${supplier.name}`,
      source_url: null,
      source_name: 'WORLD CORE X demo generator',
      content_json: JSON.stringify({ synthetic: true, generated_for: 'demo' }),
      is_synthetic: 1,
    });
    supplier.capabilities.forEach((cap) => {
      const capId = generateId('cap');
      db.prepare(
        `INSERT INTO supplier_capabilities (id, supplier_entity_id, name, name_cs, category, description, certifications_json, capacity_estimate, evidence_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        capId, id, cap.name, cap.name, cap.category,
        `Synthetic demo capability: ${cap.name}.`,
        JSON.stringify(cap.certifications), cap.capacity, evidenceId,
      );
    });
  });

  const buyerIds: string[] = [];
  BUYERS.forEach((buyer) => {
    const id = generateId('ent');
    buyerIds.push(id);
    const evidenceId = generateId('ev');
    createEntity({
      id,
      entity_type: 'buyer',
      name: buyer.name,
      name_cs: buyer.name,
      country: buyer.country,
      region: buyer.region,
      industry: buyer.industry,
      industry_cs: buyer.industry,
      description: `Synthetic demo buyer profile for ${buyer.industry}.`,
      description_cs: `Syntetický demo profil odběratele pro odvětví ${buyer.industry}.`,
      website: null,
      verification_status: 'verified',
      is_synthetic: 1,
      confidence: 0.85,
      metadata_json: null,
    });
    addEvidence({
      id: evidenceId,
      subject_entity_id: id,
      evidence_type: 'synthetic_demo',
      title: `Synthetic demo evidence for ${buyer.name}`,
      source_url: null,
      source_name: 'WORLD CORE X demo generator',
      content_json: JSON.stringify({ synthetic: true, generated_for: 'demo' }),
      is_synthetic: 1,
    });
    buyer.needs.forEach((need) => {
      db.prepare(
        `INSERT INTO procurement_needs (id, buyer_entity_id, title, title_cs, category, quantity, required_certifications_json, deadline, evidence_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        generateId('need'), id, need.title, need.title, need.category,
        need.quantity, JSON.stringify(need.certs), '2026-09-30', evidenceId,
      );
    });
  });

  const institutionIds: string[] = [];
  INSTITUTIONS.forEach((inst) => {
    const id = generateId('ent');
    institutionIds.push(id);
    const evidenceId = generateId('ev');
    createEntity({
      id,
      entity_type: 'research_institution',
      name: inst.name,
      name_cs: inst.name,
      country: inst.country,
      region: null,
      industry: inst.field,
      industry_cs: inst.field,
      description: `Synthetic demo research institution profile for ${inst.field}.`,
      description_cs: `Syntetický demo profil výzkumné instituce pro oblast ${inst.field}.`,
      website: null,
      verification_status: 'verified',
      is_synthetic: 1,
      confidence: 0.8,
      metadata_json: null,
    });
    addEvidence({
      id: evidenceId,
      subject_entity_id: id,
      evidence_type: 'synthetic_demo',
      title: `Synthetic demo evidence for ${inst.name}`,
      source_url: null,
      source_name: 'WORLD CORE X demo generator',
      content_json: JSON.stringify({ synthetic: true }),
      is_synthetic: 1,
    });
  });

  PATENTS.forEach((patent) => {
    const holderId = supplierIds[patent.holder] ?? supplierIds[0];
    const id = generateId('pat');
    const evidenceId = generateId('ev');
    addEvidence({
      id: evidenceId,
      subject_entity_id: holderId,
      evidence_type: 'synthetic_demo',
      title: `Synthetic demo patent evidence for ${patent.number}`,
      source_url: null,
      source_name: 'WORLD CORE X demo generator',
      content_json: JSON.stringify({ synthetic: true }),
      is_synthetic: 1,
    });
    db.prepare(
      `INSERT INTO patents (id, holder_entity_id, patent_number, title, technology_category, filing_year, jurisdiction, evidence_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, holderId, patent.number, patent.title, patent.category, patent.year, patent.jurisdiction, evidenceId);
  });

  PROJECTS.forEach((project) => {
    const instId = institutionIds[project.institution] ?? institutionIds[0];
    const id = generateId('prj');
    const evidenceId = generateId('ev');
    addEvidence({
      id: evidenceId,
      subject_entity_id: instId,
      evidence_type: 'synthetic_demo',
      title: `Synthetic demo project evidence for ${project.title}`,
      source_url: null,
      source_name: 'WORLD CORE X demo generator',
      content_json: JSON.stringify({ synthetic: true }),
      is_synthetic: 1,
    });
    db.prepare(
      `INSERT INTO research_projects (id, institution_entity_id, title, field, start_year, end_year, funding, evidence_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, instId, project.title, project.field, project.start, project.end, project.funding, evidenceId);
  });

  // Knowledge graph: connect suppliers to buyers where categories overlap.
  const buyerEntities = BUYERS.map((b, index) => ({ ...b, id: buyerIds[index] }));
  const supplierEntities = SUPPLIERS.map((s, index) => ({ ...s, id: supplierIds[index] }));
  for (const buyer of buyerEntities) {
    for (const supplier of supplierEntities) {
      const supplierCategories = new Set(supplier.capabilities.map((c) => c.category));
      const overlap = buyer.needs.filter((n) => supplierCategories.has(n.category));
      if (overlap.length > 0) {
        const edgeId = generateId('edge');
        addKgEdge({
          id: edgeId,
          subject_entity_id: supplier.id,
          predicate: 'supplies',
          object_entity_id: buyer.id,
          weight: 0.6 + 0.1 * overlap.length,
          evidence_id: null,
          is_synthetic: 1,
        });
      }
    }
  }
}
