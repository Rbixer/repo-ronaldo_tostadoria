import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { modulesFor } from './access.js';
import {
  calculatePayroll,
  deliveryDeadline,
  hoursRemaining,
  lbToQq,
  priceLbFromQq,
  priceQqFromLb,
  round,
  timeStatus,
} from './calc.js';
import { query } from './db.js';
import { asId, asNumber, httpError, required } from './http.js';
import { monthDate } from './format.js';

const WRITABLE = new Set([
  'intakes', 'inventory_lots', 'formulas', 'transformations', 'roasts', 'quality_analyses',
  'sales_orders', 'sales_order_items', 'fixed_costs', 'employees', 'payroll_entries',
  'varieties', 'process_types', 'packaging_types', 'clients', 'users',
]);

async function insertRow(db, table, data) {
  if (!WRITABLE.has(table)) throw httpError(500, 'Tabla no permitida.');
  const keys = Object.keys(data);
  const values = Object.values(data);
  const sql = `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map((_, index) => `$${index + 1}`).join(', ')}) RETURNING *`;
  const { rows } = await db.query(sql, values);
  return rows[0];
}

export async function getSettings(db) {
  const { rows } = await db.query('SELECT * FROM app_settings WHERE id = 1');
  if (!rows[0]) throw httpError(500, 'No está configurado el beneficio.');
  return rows[0];
}

export function publicUser(user) {
  return {
    id: user.id,
    full_name: user.full_name,
    username: user.username,
    role: user.role,
    active: user.active,
    modules: modulesFor(user.role),
  };
}

export async function authenticate(db, username, password) {
  const normalized = String(username || '').trim().toLowerCase();
  const { rows } = await db.query('SELECT * FROM users WHERE username = $1', [normalized]);
  const user = rows[0];
  if (!user || !user.active) throw httpError(401, 'Credenciales incorrectas.');
  const matches = await bcrypt.compare(String(password || ''), user.password_hash);
  if (!matches) throw httpError(401, 'Credenciales incorrectas.');
  return publicUser(user);
}

const INTAKE_FROM = `
  SELECT i.*, v.name AS variety_name, p.name AS process_name, pk.name AS packaging_name,
         c.name AS client_name, u.full_name AS created_by_name,
         l.id AS lot_id, l.lot_code, l.available_lb, l.available_qq, l.price_per_qq, l.price_per_lb
  FROM intakes i
  JOIN varieties v ON v.id = i.variety_id
  JOIN process_types p ON p.id = i.process_type_id
  LEFT JOIN packaging_types pk ON pk.id = i.packaging_type_id
  LEFT JOIN clients c ON c.id = i.client_id
  LEFT JOIN users u ON u.id = i.created_by
  LEFT JOIN inventory_lots l ON l.intake_id = i.id AND l.parent_lot_id IS NULL
`;

export async function listIntakes(db) {
  const { rows } = await db.query(`${INTAKE_FROM} ORDER BY i.received_at DESC LIMIT 300`);
  return rows;
}

export async function getIntake(db, id) {
  const { rows } = await db.query(`${INTAKE_FROM} WHERE i.id = $1`, [id]);
  if (!rows[0]) throw httpError(404, 'El ingreso no existe.');
  return rows[0];
}

async function activeCatalog(db, table, id, label) {
  const allowed = new Set(['varieties', 'process_types', 'packaging_types']);
  if (!allowed.has(table)) throw httpError(500, 'Catálogo no permitido.');
  const { rows } = await db.query(`SELECT * FROM ${table} WHERE id = $1 AND active`, [id]);
  if (!rows[0]) throw httpError(400, `${label} no está disponible.`);
  return rows[0];
}

export async function createIntake(db, body, userId) {
  const settings = await getSettings(db);
  const phone = required(body.phone, 'El teléfono');
  if (!/^[0-9+\-\s()]{8,20}$/.test(phone)) throw httpError(400, 'Ingrese un teléfono válido.');
  const variety = await activeCatalog(db, 'varieties', asId(body.variety_id, 'La variedad'), 'La variedad');
  const process = await activeCatalog(db, 'process_types', asId(body.process_type_id, 'El proceso'), 'El proceso');
  const packaging = await activeCatalog(db, 'packaging_types', asId(body.packaging_type_id, 'El tipo de empaque'), 'El tipo de empaque');
  const stage = body.stage || 'pergamino';
  if (!['pergamino', 'trilla', 'tostado', 'almacenamiento'].includes(stage)) {
    throw httpError(400, 'La etapa de existencia no es válida.');
  }
  if (!['gramos', 'molienda'].includes(body.roast_mode)) {
    throw httpError(400, 'Indique si el tueste va en gramos o la molienda en porcentaje.');
  }
  const roastGrams = body.roast_mode === 'gramos' ? asNumber(body.roast_grams, 'Los gramos de tueste') : null;
  const grindPercent = body.roast_mode === 'molienda' ? asNumber(body.grind_percent, 'El porcentaje de molienda') : null;
  if (body.roast_mode === 'gramos' && roastGrams <= 0) throw httpError(400, 'Los gramos de tueste deben ser mayores a cero.');
  if (body.roast_mode === 'molienda' && (grindPercent < 0 || grindPercent > 100)) {
    throw httpError(400, 'La molienda debe estar entre 0 y 100%.');
  }
  const gross = asNumber(body.gross_lb, 'El peso bruto');
  const tare = body.tare_lb == null || body.tare_lb === '' ? 0 : asNumber(body.tare_lb, 'La tara');
  if (gross <= 0) throw httpError(400, 'El peso bruto debe ser mayor a cero.');
  if (tare < 0 || tare >= gross) throw httpError(400, 'La tara debe ser menor que el peso bruto.');
  const net = round(gross - tare, 3);
  const netQq = lbToQq(net, settings.qq_to_lb);
  let moisture = null;
  if (body.moisture_percent != null && body.moisture_percent !== '') {
    moisture = asNumber(body.moisture_percent, 'La humedad');
    if (moisture < 0 || moisture > 100) throw httpError(400, 'La humedad debe estar entre 0 y 100%.');
  }
  let clientId = null;
  if (body.client_id) {
    clientId = asId(body.client_id, 'El cliente');
    const client = await db.query('SELECT id FROM clients WHERE id = $1 AND active', [clientId]);
    if (!client.rows[0]) throw httpError(400, 'El cliente seleccionado no está activo.');
  }
  const isMaquila = Boolean(body.is_maquila);
  const ticketInput = String(body.ticket_number || '').trim();
  const intake = await insertRow(db, 'intakes', {
    ticket_number: ticketInput || `PEND-${crypto.randomUUID()}`,
    is_maquila: isMaquila,
    ownership: isMaquila ? 'maquila' : 'propio',
    client_id: clientId,
    producer_name: body.producer_name ? String(body.producer_name).trim() : null,
    phone,
    variety_id: variety.id,
    process_type_id: process.id,
    stage,
    roast_mode: body.roast_mode,
    roast_grams: roastGrams,
    grind_percent: grindPercent,
    packaging_type_id: packaging.id,
    gross_lb: round(gross, 3),
    tare_lb: round(tare, 3),
    net_lb: net,
    net_qq: netQq,
    moisture_percent: moisture,
    scale_source: String(body.scale_source || 'manual').slice(0, 40),
    com_port: body.com_port ? String(body.com_port).slice(0, 80) : null,
    notes: body.notes ? String(body.notes).trim() : null,
    created_by: userId,
  });
  if (!ticketInput) {
    await db.query('UPDATE intakes SET ticket_number = $1 WHERE id = $2', [
      `ING-${new Date().getFullYear()}-${String(intake.id).padStart(5, '0')}`,
      intake.id,
    ]);
  }
  await insertRow(db, 'inventory_lots', {
    lot_code: `LOT-${String(intake.id).padStart(5, '0')}`,
    intake_id: intake.id,
    ownership: isMaquila ? 'maquila' : 'propio',
    variety_id: variety.id,
    process_type_id: process.id,
    stage,
    net_lb: net,
    net_qq: netQq,
    available_lb: net,
    available_qq: netQq,
    moisture_percent: moisture,
  });
  return getIntake(db, intake.id);
}

export async function annulIntake(db, id) {
  const intake = await getIntake(db, asId(id, 'El ingreso'));
  if (intake.status !== 'activo') throw httpError(400, 'El ingreso ya está anulado.');
  const { rows } = await db.query('SELECT * FROM inventory_lots WHERE intake_id = $1 ORDER BY id', [intake.id]);
  if (rows.length !== 1) throw httpError(400, 'Este ingreso ya tiene existencias derivadas y no se puede anular.');
  const lot = rows[0];
  if (Math.abs(Number(lot.available_lb) - Number(lot.net_lb)) > 0.001 || !lot.active) {
    throw httpError(400, 'El peso de este ingreso ya salió del inventario.');
  }
  await db.query('UPDATE inventory_lots SET active = FALSE, available_lb = 0, available_qq = 0 WHERE id = $1', [lot.id]);
  await db.query(`UPDATE intakes SET status = 'anulado' WHERE id = $1`, [intake.id]);
  return getIntake(db, intake.id);
}

function enrichFormula(row) {
  return { ...row, time_status: timeStatus(row.deadline_at, row.status), hours_remaining: hoursRemaining(row.deadline_at) };
}

const FORMULA_FROM = `
  SELECT f.*, c.name AS client_name, i.ticket_number, u.full_name AS created_by_name
  FROM formulas f
  LEFT JOIN clients c ON c.id = f.client_id
  LEFT JOIN intakes i ON i.id = f.intake_id
  LEFT JOIN users u ON u.id = f.created_by
`;

export async function listFormulas(db) {
  const { rows } = await db.query(`${FORMULA_FROM} ORDER BY f.deadline_at ASC LIMIT 300`);
  return rows.map(enrichFormula);
}

export async function createFormula(db, body, userId) {
  const settings = await getSettings(db);
  const name = required(body.name, 'El nombre de la fórmula');
  let intakeId = null;
  let clientId = null;
  if (body.intake_id) {
    intakeId = asId(body.intake_id, 'El ingreso');
    const intake = await db.query(`SELECT id FROM intakes WHERE id = $1 AND status = 'activo'`, [intakeId]);
    if (!intake.rows[0]) throw httpError(400, 'El ingreso vinculado no está activo.');
  }
  if (body.client_id) {
    clientId = asId(body.client_id, 'El cliente');
    const client = await db.query('SELECT id FROM clients WHERE id = $1 AND active', [clientId]);
    if (!client.rows[0]) throw httpError(400, 'El cliente no está activo.');
  }
  const created = await insertRow(db, 'formulas', {
    code: `PEND-${crypto.randomUUID()}`,
    name,
    intake_id: intakeId,
    client_id: clientId,
    description: body.description ? String(body.description).trim() : null,
    instructions: body.instructions ? String(body.instructions).trim() : null,
    status: 'pendiente',
    deadline_at: deliveryDeadline(new Date(), settings.delivery_hours),
    created_by: userId,
  });
  await db.query('UPDATE formulas SET code = $1 WHERE id = $2', [`FRM-${String(created.id).padStart(5, '0')}`, created.id]);
  const { rows } = await db.query(`${FORMULA_FROM} WHERE f.id = $1`, [created.id]);
  return enrichFormula(rows[0]);
}

export async function updateFormula(db, id, body) {
  const formulaId = asId(id, 'La fórmula');
  const current = await db.query('SELECT * FROM formulas WHERE id = $1', [formulaId]);
  if (!current.rows[0]) throw httpError(404, 'La fórmula no existe.');
  const status = body.status || current.rows[0].status;
  if (!['pendiente', 'en_proceso', 'listo', 'entregado'].includes(status)) {
    throw httpError(400, 'El estado de la fórmula no es válido.');
  }
  await db.query(
    `UPDATE formulas SET status = $1, description = $2, instructions = $3 WHERE id = $4`,
    [
      status,
      body.description != null ? String(body.description).trim() : current.rows[0].description,
      body.instructions != null ? String(body.instructions).trim() : current.rows[0].instructions,
      formulaId,
    ],
  );
  const { rows } = await db.query(`${FORMULA_FROM} WHERE f.id = $1`, [formulaId]);
  return enrichFormula(rows[0]);
}

const LOT_FROM = `
  SELECT l.*, v.name AS variety_name, p.name AS process_name, i.ticket_number, i.phone,
         i.producer_name, i.is_maquila, i.status AS intake_status
  FROM inventory_lots l
  LEFT JOIN varieties v ON v.id = l.variety_id
  LEFT JOIN process_types p ON p.id = l.process_type_id
  LEFT JOIN intakes i ON i.id = l.intake_id
`;

async function summary(db) {
  const intakes = await db.query(`
    SELECT
      COALESCE(SUM(net_lb) FILTER (WHERE status = 'activo'), 0) AS net_lb,
      COALESCE(SUM(net_qq) FILTER (WHERE status = 'activo'), 0) AS net_qq,
      COALESCE(SUM(net_lb) FILTER (WHERE status = 'activo' AND ownership = 'maquila'), 0) AS maquila_lb,
      COALESCE(SUM(net_qq) FILTER (WHERE status = 'activo' AND ownership = 'maquila'), 0) AS maquila_qq,
      COALESCE(SUM(net_lb) FILTER (WHERE status = 'activo' AND ownership = 'propio'), 0) AS propio_lb,
      COALESCE(SUM(net_qq) FILTER (WHERE status = 'activo' AND ownership = 'propio'), 0) AS propio_qq
    FROM intakes
  `);
  const stages = await db.query(`
    SELECT stage, COALESCE(SUM(available_lb), 0) AS available_lb, COALESCE(SUM(available_qq), 0) AS available_qq
    FROM inventory_lots WHERE active GROUP BY stage
  `);
  const byStage = { pergamino: emptyStage(), trilla: emptyStage(), tostado: emptyStage(), almacenamiento: emptyStage() };
  for (const row of stages.rows) byStage[row.stage] = { available_lb: row.available_lb, available_qq: row.available_qq };
  const availableQq = Object.values(byStage).reduce((sum, row) => sum + Number(row.available_qq), 0);
  const availableLb = Object.values(byStage).reduce((sum, row) => sum + Number(row.available_lb), 0);
  return { ...intakes.rows[0], available_qq: round(availableQq, 4), available_lb: round(availableLb, 3), by_stage: byStage };
}

function emptyStage() {
  return { available_lb: 0, available_qq: 0 };
}

export async function inventorySnapshot(db, filters = {}) {
  const params = [];
  const where = ['1 = 1'];
  if (filters.ownership === 'maquila' || filters.ownership === 'propio') {
    params.push(filters.ownership);
    where.push(`l.ownership = $${params.length}`);
  }
  if (['pergamino', 'trilla', 'tostado', 'almacenamiento'].includes(filters.stage)) {
    params.push(filters.stage);
    where.push(`l.stage = $${params.length}`);
  }
  if (filters.available === '1') where.push('l.active = TRUE AND l.available_lb > 0');
  if (filters.q) {
    params.push(`%${String(filters.q).replace(/[%_]/g, '')}%`);
    where.push(`(l.lot_code ILIKE $${params.length} OR COALESCE(i.ticket_number, '') ILIKE $${params.length} OR COALESCE(v.name, '') ILIKE $${params.length})`);
  }
  const lots = await db.query(`${LOT_FROM} WHERE ${where.join(' AND ')} ORDER BY l.created_at DESC LIMIT 400`, params);
  const transformations = await db.query(`
    SELECT t.*, s.lot_code AS source_code, d.lot_code AS target_code
    FROM transformations t
    JOIN inventory_lots s ON s.id = t.source_lot_id
    JOIN inventory_lots d ON d.id = t.target_lot_id
    ORDER BY t.created_at DESC LIMIT 150
  `);
  return { summary: await summary(db), lots: lots.rows, transformations: transformations.rows };
}

async function lockLot(db, id) {
  const { rows } = await db.query(`${LOT_FROM} WHERE l.id = $1 FOR UPDATE OF l`, [asId(id, 'El lote')]);
  if (!rows[0] || !rows[0].active) throw httpError(404, 'El lote no está disponible.');
  return rows[0];
}

async function consumeLot(db, lot, weightLb, settings) {
  const weight = round(weightLb, 3);
  if (!(weight > 0)) throw httpError(400, 'El peso a mover debe ser mayor a cero.');
  if (weight - Number(lot.available_lb) > 0.0005) {
    throw httpError(400, `El lote ${lot.lot_code} solo tiene ${Number(lot.available_lb).toFixed(3)} lb disponibles.`);
  }
  const available = round(Number(lot.available_lb) - weight, 3);
  await db.query('UPDATE inventory_lots SET available_lb = $1, available_qq = $2 WHERE id = $3', [
    available,
    lbToQq(available, settings.qq_to_lb),
    lot.id,
  ]);
}

async function createDerivedLot(db, source, stage, weightLb, settings) {
  const net = round(weightLb, 3);
  const qq = lbToQq(net, settings.qq_to_lb);
  const created = await insertRow(db, 'inventory_lots', {
    lot_code: `PEND-${crypto.randomUUID()}`,
    intake_id: source.intake_id,
    parent_lot_id: source.id,
    ownership: source.ownership,
    variety_id: source.variety_id,
    process_type_id: source.process_type_id,
    stage,
    net_lb: net,
    net_qq: qq,
    available_lb: net,
    available_qq: qq,
    moisture_percent: source.moisture_percent,
    price_per_qq: source.price_per_qq,
    price_per_lb: source.price_per_lb,
  });
  const prefix = { pergamino: 'PER', trilla: 'TRI', tostado: 'TST', almacenamiento: 'ALM' }[stage];
  const { rows } = await db.query('UPDATE inventory_lots SET lot_code = $1 WHERE id = $2 RETURNING *', [
    `${prefix}-${String(created.id).padStart(5, '0')}`,
    created.id,
  ]);
  return rows[0];
}

export async function transformLot(db, id, body, userId) {
  const settings = await getSettings(db);
  const stage = body.stage;
  if (!['trilla', 'almacenamiento', 'pergamino', 'tostado'].includes(stage)) {
    throw httpError(400, 'Seleccione la etapa de destino.');
  }
  const source = await lockLot(db, id);
  if (source.stage === stage) throw httpError(400, 'El lote ya está en esa etapa.');
  const weight = asNumber(body.weight_lb, 'El peso a transformar');
  await consumeLot(db, source, weight, settings);
  const target = await createDerivedLot(db, source, stage, weight, settings);
  await insertRow(db, 'transformations', {
    source_lot_id: source.id,
    target_lot_id: target.id,
    stage,
    weight_in_lb: round(weight, 3),
    weight_out_lb: round(weight, 3),
    weight_out_qq: target.net_qq,
    notes: body.notes ? String(body.notes).trim() : null,
    created_by: userId,
  });
  return target;
}

export async function setLotPrice(db, id, body) {
  const settings = await getSettings(db);
  const lot = await lockLot(db, id);
  const hasQq = body.price_per_qq != null && body.price_per_qq !== '';
  const hasLb = body.price_per_lb != null && body.price_per_lb !== '';
  if (!hasQq && !hasLb) throw httpError(400, 'Indique el precio por quintal o por libra.');
  let priceQq = hasQq ? round(asNumber(body.price_per_qq, 'El precio por qq'), 2) : null;
  let priceLb = hasLb ? round(asNumber(body.price_per_lb, 'El precio por lb'), 4) : null;
  if (hasQq && !hasLb) priceLb = priceLbFromQq(priceQq, settings.qq_to_lb);
  if (hasLb && !hasQq) priceQq = priceQqFromLb(priceLb, settings.qq_to_lb);
  if (priceQq <= 0 || priceLb <= 0) throw httpError(400, 'El precio debe ser mayor a cero.');
  await db.query('UPDATE inventory_lots SET price_per_qq = $1, price_per_lb = $2 WHERE id = $3', [priceQq, priceLb, lot.id]);
  const { rows } = await db.query(`${LOT_FROM} WHERE l.id = $1`, [lot.id]);
  return rows[0];
}

export async function createRoast(db, body, userId) {
  const settings = await getSettings(db);
  const shipment = required(body.shipment_number, 'El número de proceso de envío');
  const source = await lockLot(db, body.lot_id);
  const weightIn = asNumber(body.weight_in_lb, 'El peso de entrada');
  const weightOut = asNumber(body.weight_out_lb, 'El peso tostado');
  if (weightOut - weightIn > 0.0005) throw httpError(400, 'El peso tostado no puede superar el peso de entrada.');
  let moisture = null;
  if (body.moisture_percent != null && body.moisture_percent !== '') {
    moisture = asNumber(body.moisture_percent, 'La humedad');
    if (moisture < 0 || moisture > 100) throw httpError(400, 'La humedad debe estar entre 0 y 100%.');
  }
  let formulaId = null;
  if (body.formula_id) {
    formulaId = asId(body.formula_id, 'La fórmula');
    const formula = await db.query('SELECT id FROM formulas WHERE id = $1', [formulaId]);
    if (!formula.rows[0]) throw httpError(400, 'La fórmula no existe.');
  }
  await consumeLot(db, source, weightIn, settings);
  const output = await createDerivedLot(db, { ...source, moisture_percent: moisture ?? source.moisture_percent }, 'tostado', weightOut, settings);
  await insertRow(db, 'transformations', {
    source_lot_id: source.id,
    target_lot_id: output.id,
    stage: 'tostado',
    weight_in_lb: round(weightIn, 3),
    weight_out_lb: round(weightOut, 3),
    weight_out_qq: output.net_qq,
    notes: `Tueste ${shipment}`,
    created_by: userId,
  });
  const roast = await insertRow(db, 'roasts', {
    shipment_number: shipment,
    intake_id: source.intake_id,
    source_lot_id: source.id,
    formula_id: formulaId,
    weight_in_lb: round(weightIn, 3),
    weight_out_lb: round(weightOut, 3),
    weight_out_qq: output.net_qq,
    yield_percent: round((weightOut / weightIn) * 100, 2),
    moisture_percent: moisture,
    output_lot_id: output.id,
    notes: body.notes ? String(body.notes).trim() : null,
    created_by: userId,
  });
  return getRoast(db, roast.id);
}

const ROAST_FROM = `
  SELECT r.*, s.lot_code AS source_code, o.lot_code AS output_code, v.name AS variety_name,
         i.ticket_number, f.code AS formula_code
  FROM roasts r
  JOIN inventory_lots s ON s.id = r.source_lot_id
  JOIN inventory_lots o ON o.id = r.output_lot_id
  LEFT JOIN varieties v ON v.id = s.variety_id
  LEFT JOIN intakes i ON i.id = r.intake_id
  LEFT JOIN formulas f ON f.id = r.formula_id
`;

export async function listRoasts(db) {
  const { rows } = await db.query(`${ROAST_FROM} ORDER BY r.roasted_at DESC LIMIT 300`);
  return rows;
}

export async function getRoast(db, id) {
  const { rows } = await db.query(`${ROAST_FROM} WHERE r.id = $1`, [id]);
  if (!rows[0]) throw httpError(404, 'El registro de tostado no existe.');
  return rows[0];
}

export async function createQuality(db, body, userId) {
  const lot = await lockLot(db, body.lot_id);
  const quality = asNumber(body.quality_percent, 'El porcentaje de calidad');
  if (quality < 0 || quality > 100) throw httpError(400, 'La calidad debe estar entre 0 y 100%.');
  let cupping = null;
  if (body.cupping_score != null && body.cupping_score !== '') {
    cupping = asNumber(body.cupping_score, 'La catación');
    if (cupping < 0 || cupping > 100) throw httpError(400, 'La catación debe estar entre 0 y 100.');
  }
  let moisture = null;
  if (body.moisture_percent != null && body.moisture_percent !== '') {
    moisture = asNumber(body.moisture_percent, 'La humedad');
    if (moisture < 0 || moisture > 100) throw httpError(400, 'La humedad debe estar entre 0 y 100%.');
  }
  const created = await insertRow(db, 'quality_analyses', {
    lot_id: lot.id,
    quality_percent: round(quality, 2),
    notes: body.notes ? String(body.notes).trim() : null,
    cupping_score: cupping == null ? null : round(cupping, 2),
    cupping_notes: body.cupping_notes ? String(body.cupping_notes).trim() : null,
    moisture_percent: moisture,
    created_by: userId,
  });
  if (moisture != null) await db.query('UPDATE inventory_lots SET moisture_percent = $1 WHERE id = $2', [moisture, lot.id]);
  return { ...(await getQuality(db, created.id)), reference: (await summary(db)).by_stage };
}

const QUALITY_FROM = `
  SELECT q.*, l.lot_code, l.stage, l.ownership, l.available_qq, l.net_qq, v.name AS variety_name, i.ticket_number, p.name AS process_name
  FROM quality_analyses q
  JOIN inventory_lots l ON l.id = q.lot_id
  LEFT JOIN varieties v ON v.id = l.variety_id
  LEFT JOIN intakes i ON i.id = l.intake_id
  LEFT JOIN process_types p ON p.id = l.process_type_id
`;

export async function listQuality(db) {
  const { rows } = await db.query(`${QUALITY_FROM} ORDER BY q.created_at DESC LIMIT 300`);
  return { analyses: rows, reference: (await summary(db)).by_stage };
}

async function getQuality(db, id) {
  const { rows } = await db.query(`${QUALITY_FROM} WHERE q.id = $1`, [id]);
  if (!rows[0]) throw httpError(404, 'El análisis no existe.');
  return rows[0];
}

export async function listClients(db, term) {
  const params = [];
  let where = '';
  if (term) {
    params.push(`%${String(term).replace(/[%_]/g, '')}%`);
    where = `WHERE name ILIKE $1 OR COALESCE(phone, '') ILIKE $1 OR COALESCE(nit, '') ILIKE $1 OR COALESCE(email, '') ILIKE $1`;
  }
  const { rows } = await db.query(`SELECT * FROM clients ${where} ORDER BY active DESC, name ASC LIMIT 200`, params);
  return rows;
}

export async function createClient(db, body) {
  const name = required(body.name, 'El nombre del cliente');
  return insertRow(db, 'clients', {
    name,
    phone: emptyToNull(body.phone),
    email: emptyToNull(body.email),
    nit: emptyToNull(body.nit),
    address: emptyToNull(body.address),
    notes: emptyToNull(body.notes),
  });
}

export async function updateClient(db, id, body) {
  const clientId = asId(id, 'El cliente');
  const current = await db.query('SELECT * FROM clients WHERE id = $1', [clientId]);
  if (!current.rows[0]) throw httpError(404, 'El cliente no existe.');
  const name = body.name != null ? required(body.name, 'El nombre del cliente') : current.rows[0].name;
  const { rows } = await db.query(
    `UPDATE clients SET name=$1, phone=$2, email=$3, nit=$4, address=$5, notes=$6, active=$7 WHERE id=$8 RETURNING *`,
    [
      name,
      body.phone != null ? emptyToNull(body.phone) : current.rows[0].phone,
      body.email != null ? emptyToNull(body.email) : current.rows[0].email,
      body.nit != null ? emptyToNull(body.nit) : current.rows[0].nit,
      body.address != null ? emptyToNull(body.address) : current.rows[0].address,
      body.notes != null ? emptyToNull(body.notes) : current.rows[0].notes,
      body.active == null ? current.rows[0].active : Boolean(body.active),
      clientId,
    ],
  );
  return rows[0];
}

function emptyToNull(value) {
  const text = String(value ?? '').trim();
  return text ? text : null;
}

export async function listNamed(db, table) {
  const allowed = new Set(['varieties', 'process_types', 'packaging_types']);
  if (!allowed.has(table)) throw httpError(500, 'Catálogo no permitido.');
  const { rows } = await db.query(`SELECT * FROM ${table} ORDER BY name ASC, id ASC`);
  return rows;
}

export async function createNamed(db, table, body) {
  const name = required(body.name, 'El nombre');
  if (table === 'packaging_types') {
    const capacity = body.capacity_lb == null || body.capacity_lb === '' ? null : asNumber(body.capacity_lb, 'La capacidad');
    if (capacity != null && capacity < 0) throw httpError(400, 'La capacidad no puede ser negativa.');
    return insertRow(db, table, { name, capacity_lb: capacity });
  }
  return insertRow(db, table, { name });
}

export async function setNamedActive(db, table, id, active) {
  const allowed = new Set(['varieties', 'process_types', 'packaging_types']);
  if (!allowed.has(table)) throw httpError(500, 'Catálogo no permitido.');
  const { rows } = await db.query(`UPDATE ${table} SET active = $1 WHERE id = $2 RETURNING *`, [Boolean(active), asId(id, 'El registro')]);
  if (!rows[0]) throw httpError(404, 'El registro no existe.');
  return rows[0];
}

export async function createSale(db, body, userId) {
  const settings = await getSettings(db);
  const clientId = asId(body.client_id, 'El cliente');
  const client = await db.query('SELECT * FROM clients WHERE id = $1 AND active', [clientId]);
  if (!client.rows[0]) throw httpError(400, 'Seleccione un cliente activo.');
  if (!Array.isArray(body.items) || body.items.length === 0) throw httpError(400, 'Agregue al menos una línea de producto.');
  const order = await insertRow(db, 'sales_orders', {
    order_number: `PEND-${crypto.randomUUID()}`,
    client_id: clientId,
    status: 'confirmada',
    notes: emptyToNull(body.notes),
    packaging_notes: emptyToNull(body.packaging_notes),
    subtotal: 0,
    created_by: userId,
  });
  let subtotal = 0;
  for (const item of body.items) {
    const lot = await lockLot(db, item.lot_id);
    if (lot.price_per_lb == null) throw httpError(400, `Asigne precio al lote ${lot.lot_code} en Maquila antes de vender.`);
    const packages = item.packages == null || item.packages === '' ? 1 : asNumber(item.packages, 'Los bultos');
    if (!Number.isInteger(packages) || packages <= 0) throw httpError(400, 'La cantidad de bultos debe ser un entero mayor a cero.');
    const weight = asNumber(item.weight_lb, 'El peso de la línea');
    await consumeLot(db, lot, weight, settings);
    const line = round(weight * Number(lot.price_per_lb), 2);
    subtotal = round(subtotal + line, 2);
    let packagingId = null;
    if (item.packaging_type_id) packagingId = asId(item.packaging_type_id, 'El empaque');
    await insertRow(db, 'sales_order_items', {
      order_id: order.id,
      lot_id: lot.id,
      packaging_type_id: packagingId,
      packages,
      weight_lb: round(weight, 3),
      weight_qq: lbToQq(weight, settings.qq_to_lb),
      unit_price_lb: lot.price_per_lb,
      unit_price_qq: lot.price_per_qq,
      line_total: line,
    });
  }
  const number = `OV-${new Date().getFullYear()}-${String(order.id).padStart(5, '0')}`;
  await db.query('UPDATE sales_orders SET order_number = $1, subtotal = $2 WHERE id = $3', [number, subtotal, order.id]);
  return getSale(db, order.id);
}

export async function listSales(db) {
  const { rows } = await db.query(`
    SELECT o.*, c.name AS client_name, c.phone AS client_phone
    FROM sales_orders o JOIN clients c ON c.id = o.client_id
    ORDER BY o.created_at DESC LIMIT 200
  `);
  return rows;
}

export async function getSale(db, id) {
  const { rows } = await db.query(`
    SELECT o.*, c.name AS client_name, c.phone AS client_phone, c.nit AS client_nit, c.address AS client_address
    FROM sales_orders o JOIN clients c ON c.id = o.client_id WHERE o.id = $1
  `, [asId(id, 'La orden')]);
  if (!rows[0]) throw httpError(404, 'La orden de venta no existe.');
  const items = await db.query(`
    SELECT si.*, l.lot_code, l.ownership, v.name AS variety_name, pk.name AS packaging_name
    FROM sales_order_items si
    JOIN inventory_lots l ON l.id = si.lot_id
    LEFT JOIN varieties v ON v.id = l.variety_id
    LEFT JOIN packaging_types pk ON pk.id = si.packaging_type_id
    WHERE si.order_id = $1 ORDER BY si.id
  `, [rows[0].id]);
  return { ...rows[0], items: items.rows };
}

export async function updateSaleStatus(db, id, status) {
  const settings = await getSettings(db);
  const sale = await getSale(db, id);
  if (!['entregada', 'anulada'].includes(status)) throw httpError(400, 'El estado solicitado no es válido.');
  if (sale.status === 'anulada') throw httpError(400, 'La orden anulada no se puede modificar.');
  if (status === 'entregada' && sale.status !== 'confirmada') throw httpError(400, 'Solo una orden confirmada se puede marcar como entregada.');
  if (status === 'anulada') {
    if (sale.status !== 'confirmada') throw httpError(400, 'Solo una orden confirmada se puede anular.');
    for (const item of sale.items) {
      const { rows } = await db.query('SELECT * FROM inventory_lots WHERE id = $1 FOR UPDATE', [item.lot_id]);
      const available = round(Number(rows[0].available_lb) + Number(item.weight_lb), 3);
      await db.query('UPDATE inventory_lots SET available_lb = $1, available_qq = $2, active = TRUE WHERE id = $3', [
        available,
        lbToQq(available, settings.qq_to_lb),
        item.lot_id,
      ]);
    }
  }
  await db.query('UPDATE sales_orders SET status = $1 WHERE id = $2', [status, sale.id]);
  return getSale(db, sale.id);
}

export async function listCosts(db) {
  const { rows } = await db.query('SELECT * FROM fixed_costs ORDER BY period_month DESC, id DESC LIMIT 400');
  const totals = await db.query(`
    SELECT to_char(period_month, 'YYYY-MM') AS month, COALESCE(SUM(amount), 0) AS total
    FROM fixed_costs GROUP BY period_month ORDER BY period_month DESC
  `);
  return { costs: rows, totals: totals.rows };
}

export async function createCost(db, body) {
  const category = required(body.category, 'La categoría');
  const description = required(body.description, 'La descripción');
  const amount = asNumber(body.amount, 'El monto');
  if (amount < 0) throw httpError(400, 'El monto no puede ser negativo.');
  const period = monthDate(body.period_month);
  if (!period) throw httpError(400, 'Indique el mes del gasto en formato AAAA-MM.');
  return insertRow(db, 'fixed_costs', {
    category,
    description,
    amount: round(amount, 2),
    period_month: period,
    notes: emptyToNull(body.notes),
  });
}

export async function deleteCost(db, id) {
  const { rowCount } = await db.query('DELETE FROM fixed_costs WHERE id = $1', [asId(id, 'El costo')]);
  if (!rowCount) throw httpError(404, 'El costo no existe.');
  return { ok: true };
}

export async function listEmployees(db) {
  const { rows } = await db.query('SELECT * FROM employees ORDER BY active DESC, last_name, first_name');
  return rows;
}

export async function createEmployee(db, body) {
  const first = required(body.first_name, 'El nombre');
  const last = required(body.last_name, 'Los apellidos');
  const dpi = required(body.dpi, 'El DPI').replace(/\s/g, '');
  if (!/^\d{13}$/.test(dpi)) throw httpError(400, 'El DPI debe tener 13 dígitos.');
  const salary = asNumber(body.base_salary, 'El sueldo fijo');
  if (salary < 0) throw httpError(400, 'El sueldo no puede ser negativo.');
  return insertRow(db, 'employees', {
    first_name: first,
    last_name: last,
    dpi,
    phone: emptyToNull(body.phone),
    base_salary: round(salary, 2),
  });
}

export async function updateEmployee(db, id, body) {
  const employeeId = asId(id, 'El trabajador');
  const current = await db.query('SELECT * FROM employees WHERE id = $1', [employeeId]);
  if (!current.rows[0]) throw httpError(404, 'El trabajador no existe.');
  const salary = body.base_salary == null ? current.rows[0].base_salary : asNumber(body.base_salary, 'El sueldo fijo');
  if (salary < 0) throw httpError(400, 'El sueldo no puede ser negativo.');
  const { rows } = await db.query(
    `UPDATE employees SET first_name=$1, last_name=$2, phone=$3, base_salary=$4, active=$5 WHERE id=$6 RETURNING *`,
    [
      body.first_name ? required(body.first_name, 'El nombre') : current.rows[0].first_name,
      body.last_name ? required(body.last_name, 'Los apellidos') : current.rows[0].last_name,
      body.phone != null ? emptyToNull(body.phone) : current.rows[0].phone,
      round(salary, 2),
      body.active == null ? current.rows[0].active : Boolean(body.active),
      employeeId,
    ],
  );
  return rows[0];
}

async function employeeOrThrow(db, id) {
  const { rows } = await db.query('SELECT * FROM employees WHERE id = $1 AND active', [asId(id, 'El trabajador')]);
  if (!rows[0]) throw httpError(404, 'El trabajador no está activo.');
  return rows[0];
}

export async function previewPayroll(db, body) {
  const employee = await employeeOrThrow(db, body.employee_id);
  const settings = await getSettings(db);
  const hours = body.overtime_hours == null || body.overtime_hours === '' ? 0 : asNumber(body.overtime_hours, 'Las horas extras');
  let calc;
  try {
    calc = calculatePayroll({ baseSalary: employee.base_salary, overtimeHours: hours, settings });
  } catch (error) {
    throw httpError(400, error.message);
  }
  return { employee_id: employee.id, employee_name: `${employee.first_name} ${employee.last_name}`, base_salary: employee.base_salary, overtime_hours: round(hours, 2), ...calc };
}

export async function savePayroll(db, body) {
  const preview = await previewPayroll(db, body);
  const period = monthDate(body.period_month);
  if (!period) throw httpError(400, 'Indique el mes de la planilla en formato AAAA-MM.');
  const { rows } = await db.query(
    `INSERT INTO payroll_entries (
      employee_id, period_month, overtime_hours, hourly_rate, overtime_amount, gross_amount,
      igss_laboral, igss_patronal, net_amount, igss_laboral_rate, igss_patronal_rate, notes
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
    ON CONFLICT (employee_id, period_month) DO UPDATE SET
      overtime_hours = EXCLUDED.overtime_hours,
      hourly_rate = EXCLUDED.hourly_rate,
      overtime_amount = EXCLUDED.overtime_amount,
      gross_amount = EXCLUDED.gross_amount,
      igss_laboral = EXCLUDED.igss_laboral,
      igss_patronal = EXCLUDED.igss_patronal,
      net_amount = EXCLUDED.net_amount,
      igss_laboral_rate = EXCLUDED.igss_laboral_rate,
      igss_patronal_rate = EXCLUDED.igss_patronal_rate,
      notes = EXCLUDED.notes
    RETURNING *`,
    [
      preview.employee_id, period, preview.overtime_hours, preview.hourlyRate, preview.overtimeAmount,
      preview.gross, preview.igssLaboral, preview.igssPatronal, preview.net, preview.igssLaboralRate,
      preview.igssPatronalRate, emptyToNull(body.notes),
    ],
  );
  return rows[0];
}

export async function listPayroll(db, month) {
  const params = [];
  let where = '';
  if (month) {
    const period = monthDate(month);
    if (!period) throw httpError(400, 'El mes no es válido.');
    params.push(period);
    where = 'WHERE p.period_month = $1';
  }
  const { rows } = await db.query(`
    SELECT p.*, e.first_name, e.last_name, e.dpi, e.base_salary
    FROM payroll_entries p JOIN employees e ON e.id = p.employee_id
    ${where}
    ORDER BY p.period_month DESC, e.last_name
  `, params);
  return rows;
}

export async function updateSettings(db, body) {
  const current = await getSettings(db);
  const next = {
    igss_laboral_rate: pickNumber(body, 'igss_laboral_rate', current.igss_laboral_rate, 'La tasa laboral del IGSS'),
    igss_patronal_rate: pickNumber(body, 'igss_patronal_rate', current.igss_patronal_rate, 'La tasa patronal del IGSS'),
    overtime_multiplier: pickNumber(body, 'overtime_multiplier', current.overtime_multiplier, 'El multiplicador de hora extra'),
    hours_per_month: pickNumber(body, 'hours_per_month', current.hours_per_month, 'Las horas del mes'),
    qq_to_lb: pickNumber(body, 'qq_to_lb', current.qq_to_lb, 'Las libras por quintal'),
    delivery_hours: body.delivery_hours == null ? current.delivery_hours : asNumber(body.delivery_hours, 'Las horas de entrega'),
    scale_unit: body.scale_unit == null ? current.scale_unit : body.scale_unit,
    scale_mode: body.scale_mode == null ? current.scale_mode || 'simulator' : body.scale_mode,
    scale_port: body.scale_port === undefined ? current.scale_port : (String(body.scale_port || '').trim() || null),
    scale_baud: body.scale_baud == null || body.scale_baud === '' ? Number(current.scale_baud || 9600) : asNumber(body.scale_baud, 'Los baudios'),
    igss_salary_cap: body.igss_salary_cap === '' || body.igss_salary_cap == null
      ? (body.igss_salary_cap === '' ? null : current.igss_salary_cap)
      : asNumber(body.igss_salary_cap, 'El techo del IGSS'),
  };
  if (next.igss_laboral_rate < 0 || next.igss_laboral_rate > 0.5) throw httpError(400, 'La tasa laboral del IGSS debe estar entre 0 y 50%.');
  if (next.igss_patronal_rate < 0 || next.igss_patronal_rate > 0.5) throw httpError(400, 'La tasa patronal del IGSS debe estar entre 0 y 50%.');
  if (next.overtime_multiplier < 1 || next.overtime_multiplier > 3) throw httpError(400, 'El multiplicador de hora extra debe estar entre 1 y 3.');
  if (next.hours_per_month <= 0 || next.hours_per_month > 400) throw httpError(400, 'Las horas del mes no son válidas.');
  if (next.qq_to_lb <= 0 || next.qq_to_lb > 1000) throw httpError(400, 'La equivalencia del quintal no es válida.');
  if (next.delivery_hours < 1 || next.delivery_hours > 240) throw httpError(400, 'El plazo de entrega debe estar entre 1 y 240 horas.');
  if (!['lb', 'kg'].includes(next.scale_unit)) throw httpError(400, 'La unidad de la báscula debe ser lb o kg.');
  if (!['simulator', 'agent', 'webserial'].includes(next.scale_mode)) throw httpError(400, 'El modo de la báscula no es válido.');
  if (next.scale_baud < 300 || next.scale_baud > 256000) throw httpError(400, 'Los baudios deben estar entre 300 y 256000.');
  if (next.scale_port && next.scale_port.length > 80) throw httpError(400, 'El puerto de la báscula es demasiado largo.');
  if (next.igss_salary_cap != null && next.igss_salary_cap <= 0) throw httpError(400, 'El techo del IGSS debe ser mayor a cero.');
  const { rows } = await db.query(
    `UPDATE app_settings SET
      igss_laboral_rate=$1, igss_patronal_rate=$2, igss_salary_cap=$3, overtime_multiplier=$4,
      hours_per_month=$5, qq_to_lb=$6, delivery_hours=$7, scale_unit=$8,
      scale_mode=$9, scale_port=$10, scale_baud=$11
     WHERE id = 1 RETURNING *`,
    [
      next.igss_laboral_rate, next.igss_patronal_rate, next.igss_salary_cap, next.overtime_multiplier,
      next.hours_per_month, next.qq_to_lb, next.delivery_hours, next.scale_unit,
      next.scale_mode, next.scale_port, next.scale_baud,
    ],
  );
  return rows[0];
}

function pickNumber(body, key, fallback, label) {
  if (body[key] == null || body[key] === '') return Number(fallback);
  return asNumber(body[key], label);
}

function dateSql(column, filters, params) {
  let sql = '';
  if (filters.from) {
    params.push(filters.from);
    sql += ` AND ${column} >= $${params.length}::date`;
  }
  if (filters.to) {
    params.push(filters.to);
    sql += ` AND ${column} < ($${params.length}::date + interval '1 day')`;
  }
  return sql;
}

function resolvePeriod(filters = {}) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala' }).format(new Date());
  const from = filters.from || `${today.slice(0, 8)}01`;
  const to = filters.to || today;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    throw httpError(400, 'Las fechas deben ir en formato AAAA-MM-DD.');
  }
  if (from > to) throw httpError(400, 'La fecha inicial no puede ser posterior a la final.');
  const days = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000) + 1;
  if (days > 366) throw httpError(400, 'El periodo no puede superar un año.');
  return { from, to, days };
}

export async function analysis(db, filters = {}) {
  const period = resolvePeriod(filters);
  const span = { from: period.from, to: period.to };

  const intakeParams = [];
  const intakeDates = dateSql('i.received_at', span, intakeParams);
  const intakes = await db.query(`
    SELECT COUNT(*)::int AS n,
           COALESCE(SUM(net_qq), 0) AS net_qq,
           COALESCE(SUM(net_lb), 0) AS net_lb,
           COALESCE(SUM(net_qq) FILTER (WHERE ownership = 'maquila'), 0) AS maquila_qq,
           COALESCE(SUM(net_qq) FILTER (WHERE ownership = 'propio'), 0) AS propio_qq,
           AVG(moisture_percent) FILTER (WHERE moisture_percent IS NOT NULL) AS moisture
    FROM intakes i
    WHERE i.status = 'activo' ${intakeDates}
  `, intakeParams);

  const bucket = period.days > 45 ? 'week' : 'day';
  const seriesParams = [period.from, period.to];
  const series = await db.query(`
    SELECT to_char(date_trunc('${bucket}', d)::date, 'DD/MM') AS label,
           COALESCE(SUM(i.net_qq), 0) AS net_qq
    FROM generate_series($1::date, $2::date, '1 day') AS d
    LEFT JOIN intakes i
      ON i.status = 'activo'
     AND (i.received_at AT TIME ZONE 'America/Guatemala')::date = d::date
    GROUP BY date_trunc('${bucket}', d)
    ORDER BY date_trunc('${bucket}', d)
  `, seriesParams);

  const varietyParams = [];
  const varieties = await db.query(`
    SELECT v.name, COUNT(*)::int AS n, COALESCE(SUM(i.net_qq), 0) AS net_qq
    FROM intakes i JOIN varieties v ON v.id = i.variety_id
    WHERE i.status = 'activo' ${dateSql('i.received_at', span, varietyParams)}
    GROUP BY v.name
    ORDER BY net_qq DESC
    LIMIT 8
  `, varietyParams);

  const roastParams = [];
  const roasts = await db.query(`
    SELECT COUNT(*)::int AS n,
           COALESCE(AVG(yield_percent), 0) AS yield,
           COALESCE(SUM(weight_in_lb), 0) AS weight_in_lb,
           COALESCE(SUM(weight_out_lb), 0) AS weight_out_lb,
           COALESCE(AVG(moisture_percent), 0) AS moisture
    FROM roasts r
    WHERE 1 = 1 ${dateSql('r.roasted_at', span, roastParams)}
  `, roastParams);

  const saleParams = [];
  const sales = await db.query(`
    SELECT COUNT(*)::int AS n, COALESCE(SUM(subtotal), 0) AS total
    FROM sales_orders
    WHERE status <> 'anulada' ${dateSql('created_at', span, saleParams)}
  `, saleParams);

  const clientParams = [];
  const clients = await db.query(`
    SELECT c.name, COUNT(o.id)::int AS n, COALESCE(SUM(o.subtotal), 0) AS total
    FROM sales_orders o JOIN clients c ON c.id = o.client_id
    WHERE o.status <> 'anulada' ${dateSql('o.created_at', span, clientParams)}
    GROUP BY c.name
    ORDER BY total DESC
    LIMIT 8
  `, clientParams);

  const costParams = [period.from, period.to];
  const costs = await db.query(`
    SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*)::int AS n
    FROM fixed_costs
    WHERE period_month >= date_trunc('month', $1::date)::date
      AND period_month <= date_trunc('month', $2::date)::date
  `, costParams);

  const payrollParams = [period.from, period.to];
  const payroll = await db.query(`
    SELECT COUNT(DISTINCT employee_id)::int AS people,
           COALESCE(SUM(gross_amount), 0) AS gross,
           COALESCE(SUM(igss_laboral), 0) AS igss,
           COALESCE(SUM(net_amount), 0) AS net
    FROM payroll_entries
    WHERE period_month >= date_trunc('month', $1::date)::date
      AND period_month <= date_trunc('month', $2::date)::date
  `, payrollParams);

  const qualityParams = [];
  const quality = await db.query(`
    SELECT COUNT(*)::int AS n,
           AVG(quality_percent) AS quality,
           AVG(cupping_score) AS cupping
    FROM quality_analyses q
    WHERE 1 = 1 ${dateSql('q.created_at', span, qualityParams)}
  `, qualityParams);

  const formulaParams = [];
  const formulas = await db.query(`
    SELECT COUNT(*)::int AS n,
           COUNT(*) FILTER (WHERE status IN ('pendiente', 'en_proceso'))::int AS open_count,
           COUNT(*) FILTER (WHERE status IN ('pendiente', 'en_proceso') AND deadline_at < now())::int AS overdue_count,
           COUNT(*) FILTER (WHERE status = 'entregado')::int AS delivered
    FROM formulas f
    WHERE 1 = 1 ${dateSql('f.created_at', span, formulaParams)}
  `, formulaParams);

  const stock = await summary(db);
  const intake = intakes.rows[0];
  const roast = roasts.rows[0];
  const sale = sales.rows[0];
  const cost = costs.rows[0];
  const pay = payroll.rows[0];
  const cup = quality.rows[0];
  const formula = formulas.rows[0];
  const loss = Number(roast.weight_in_lb) - Number(roast.weight_out_lb);

  return {
    period,
    bucket,
    kpis: {
      intakes: intake.n,
      net_qq: round(intake.net_qq, 3),
      net_lb: round(intake.net_lb, 2),
      maquila_qq: round(intake.maquila_qq, 3),
      propio_qq: round(intake.propio_qq, 3),
      moisture: intake.moisture == null ? null : round(intake.moisture, 2),
      roasts: roast.n,
      yield: round(roast.yield, 2),
      loss_lb: round(Math.max(loss, 0), 2),
      orders: sale.n,
      sales: round(sale.total, 2),
      costs: round(cost.total, 2),
      cost_lines: cost.n,
      margin: round(Number(sale.total) - Number(cost.total), 2),
      payroll_people: pay.people,
      payroll_gross: round(pay.gross, 2),
      payroll_igss: round(pay.igss, 2),
      payroll_net: round(pay.net, 2),
      quality_n: cup.n,
      quality: cup.quality == null ? null : round(cup.quality, 2),
      cupping: cup.cupping == null ? null : round(cup.cupping, 2),
      formulas: formula.n,
      formulas_open: formula.open_count,
      formulas_overdue: formula.overdue_count,
      formulas_delivered: formula.delivered,
    },
    series: series.rows,
    varieties: varieties.rows.map((row) => ({ ...row, net_qq: round(row.net_qq, 3) })),
    clients: clients.rows.map((row) => ({ ...row, total: round(row.total, 2) })),
    stages: Object.entries(stock.by_stage).map(([stage, value]) => ({
      stage,
      available_qq: round(value.available_qq, 3),
      available_lb: round(value.available_lb, 2),
    })),
    stock: {
      available_qq: stock.available_qq,
      net_qq: round(stock.net_qq, 3),
    },
  };
}

export async function reportPergamino(db, filters) {
  const params = [];
  const dates = dateSql('l.created_at', filters, params);
  const { rows } = await db.query(`
    SELECT l.lot_code, i.ticket_number, l.ownership, v.name AS variety_name, p.name AS process_name,
           l.net_lb, l.net_qq, l.available_lb, l.available_qq, l.moisture_percent, i.producer_name, l.created_at
    FROM inventory_lots l
    LEFT JOIN intakes i ON i.id = l.intake_id
    LEFT JOIN varieties v ON v.id = l.variety_id
    LEFT JOIN process_types p ON p.id = l.process_type_id
    WHERE l.stage = 'pergamino' AND (i.status IS NULL OR i.status = 'activo') ${dates}
    ORDER BY l.created_at DESC
  `, params);
  return rows;
}

export async function reportTostado(db, filters) {
  const params = [];
  const dates = dateSql('r.roasted_at', filters, params);
  const { rows } = await db.query(`
    SELECT r.shipment_number, r.roasted_at, i.ticket_number, s.lot_code AS source_code, o.lot_code AS output_code,
           v.name AS variety_name, r.weight_in_lb, r.weight_out_lb, r.weight_out_qq, r.yield_percent, r.moisture_percent
    FROM roasts r
    JOIN inventory_lots s ON s.id = r.source_lot_id
    JOIN inventory_lots o ON o.id = r.output_lot_id
    LEFT JOIN intakes i ON i.id = r.intake_id
    LEFT JOIN varieties v ON v.id = s.variety_id
    WHERE 1 = 1 ${dates}
    ORDER BY r.roasted_at DESC
  `, params);
  return rows;
}

export async function reportHumedad(db, filters) {
  const intakeParams = [];
  const roastParams = [];
  const qualityParams = [];
  const intakes = await db.query(`
    SELECT i.ticket_number AS referencia, v.name AS detalle, i.moisture_percent AS humedad, i.net_qq AS qq, i.received_at AS fecha
    FROM intakes i JOIN varieties v ON v.id = i.variety_id
    WHERE i.status = 'activo' AND i.moisture_percent IS NOT NULL ${dateSql('i.received_at', filters, intakeParams)}
  `, intakeParams);
  const roasts = await db.query(`
    SELECT r.shipment_number AS referencia, v.name AS detalle, r.moisture_percent AS humedad, r.weight_out_qq AS qq, r.roasted_at AS fecha
    FROM roasts r JOIN inventory_lots s ON s.id = r.source_lot_id LEFT JOIN varieties v ON v.id = s.variety_id
    WHERE r.moisture_percent IS NOT NULL ${dateSql('r.roasted_at', filters, roastParams)}
  `, roastParams);
  const quality = await db.query(`
    SELECT l.lot_code AS referencia, v.name AS detalle, q.moisture_percent AS humedad, l.net_qq AS qq, q.created_at AS fecha
    FROM quality_analyses q
    JOIN inventory_lots l ON l.id = q.lot_id
    LEFT JOIN varieties v ON v.id = l.variety_id
    WHERE q.moisture_percent IS NOT NULL ${dateSql('q.created_at', filters, qualityParams)}
  `, qualityParams);
  return [
    ...intakes.rows.map((row) => ({ origen: 'Ingreso', ...row })),
    ...roasts.rows.map((row) => ({ origen: 'Tostado', ...row })),
    ...quality.rows.map((row) => ({ origen: 'Calidad', ...row })),
  ].sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
}

export async function dashboard(db) {
  const stock = await summary(db);
  const formulas = await db.query(`
    SELECT COUNT(*) FILTER (WHERE status IN ('pendiente', 'en_proceso'))::int AS open_count,
           COUNT(*) FILTER (WHERE status IN ('pendiente', 'en_proceso') AND deadline_at < now())::int AS overdue_count
    FROM formulas
  `);
  const sales = await db.query(`
    SELECT COALESCE(SUM(subtotal), 0) AS total FROM sales_orders
    WHERE status <> 'anulada' AND created_at >= date_trunc('month', now())
  `);
  const costs = await db.query(`
    SELECT COALESCE(SUM(amount), 0) AS total FROM fixed_costs
    WHERE period_month = date_trunc('month', now())::date
  `);
  const people = await db.query(`SELECT COUNT(*)::int AS n FROM employees WHERE active`);
  const recent = await db.query(`${INTAKE_FROM} WHERE i.status = 'activo' ORDER BY i.received_at DESC LIMIT 6`);
  const alerts = await db.query(`${FORMULA_FROM} WHERE f.status IN ('pendiente', 'en_proceso') ORDER BY f.deadline_at ASC LIMIT 6`);
  const activity = await db.query(`
    SELECT to_char(d::date, 'DD/MM') AS label,
           COALESCE(SUM(i.net_qq), 0) AS net_qq
    FROM generate_series(
      (now() AT TIME ZONE 'America/Guatemala')::date - 13,
      (now() AT TIME ZONE 'America/Guatemala')::date,
      '1 day'
    ) AS d
    LEFT JOIN intakes i
      ON i.status = 'activo'
     AND (i.received_at AT TIME ZONE 'America/Guatemala')::date = d::date
    GROUP BY d
    ORDER BY d
  `);
  const roasts = await db.query(`
    SELECT COUNT(*)::int AS n, COALESCE(AVG(yield_percent), 0) AS yield
    FROM roasts WHERE roasted_at >= date_trunc('month', now())
  `);
  const orders = await db.query(`
    SELECT COUNT(*)::int AS n FROM sales_orders
    WHERE status <> 'anulada' AND created_at >= date_trunc('month', now())
  `);
  return {
    stock,
    formulas: formulas.rows[0],
    month_sales: sales.rows[0].total,
    month_costs: costs.rows[0].total,
    employees: people.rows[0].n,
    month_roasts: roasts.rows[0].n,
    month_yield: roasts.rows[0].yield,
    month_orders: orders.rows[0].n,
    activity: activity.rows,
    recent_intakes: recent.rows,
    formula_alerts: alerts.rows.map(enrichFormula),
  };
}

export async function listUsers(db) {
  const { rows } = await db.query('SELECT id, full_name, username, role, active, created_at FROM users ORDER BY active DESC, full_name');
  return rows.map(publicUser);
}

export async function createUser(db, body) {
  const fullName = required(body.full_name, 'El nombre');
  const username = required(body.username, 'El usuario').trim().toLowerCase();
  if (!/^[a-z][a-z0-9._]{2,31}$/.test(username)) {
    throw httpError(400, 'El usuario debe iniciar con una letra y tener entre 3 y 32 caracteres.');
  }
  const password = required(body.password, 'La contraseña');
  if (password.length < 8) throw httpError(400, 'La contraseña debe tener al menos 8 caracteres.');
  const role = required(body.role, 'El rol');
  if (!['administrador', 'operador', 'calidad', 'ventas', 'contabilidad'].includes(role)) {
    throw httpError(400, 'El rol no es válido.');
  }
  const created = await insertRow(db, 'users', {
    full_name: fullName,
    username,
    password_hash: await bcrypt.hash(password, 10),
    role,
  });
  return publicUser(created);
}

export async function updateUser(db, id, body) {
  const userId = asId(id, 'El usuario');
  const current = await db.query('SELECT * FROM users WHERE id = $1', [userId]);
  if (!current.rows[0]) throw httpError(404, 'El usuario no existe.');
  const active = body.active == null ? current.rows[0].active : Boolean(body.active);
  if (!active && current.rows[0].role === 'administrador') {
    const admins = await db.query(`SELECT COUNT(*)::int AS n FROM users WHERE role = 'administrador' AND active AND id <> $1`, [userId]);
    if (admins.rows[0].n === 0) throw httpError(400, 'Debe permanecer al menos un administrador activo.');
  }
  const { rows } = await db.query('UPDATE users SET active = $1 WHERE id = $2 RETURNING id, full_name, username, role, active, created_at', [active, userId]);
  return publicUser(rows[0]);
}

export async function employeeProfile(db, id) {
  const employeeId = asId(id, 'El trabajador');
  const { rows } = await db.query('SELECT * FROM employees WHERE id = $1', [employeeId]);
  const employee = rows[0];
  if (!employee) throw httpError(404, 'El trabajador no existe.');
  const payroll = await db.query(
    `SELECT period_month, overtime_hours, hourly_rate, overtime_amount, gross_amount,
            igss_laboral, igss_patronal, net_amount, notes
     FROM payroll_entries WHERE employee_id = $1
     ORDER BY period_month DESC LIMIT 24`,
    [employeeId],
  );
  const entries = payroll.rows;
  const sum = (key) => entries.reduce((total, row) => total + Number(row[key] || 0), 0);
  return {
    employee,
    payroll: entries,
    totals: {
      months: entries.length,
      overtime_hours: round(sum('overtime_hours'), 2),
      gross: round(sum('gross_amount'), 2),
      igss_laboral: round(sum('igss_laboral'), 2),
      net: round(sum('net_amount'), 2),
    },
    latest: entries[0] || null,
  };
}

export async function clientProfile(db, id) {
  const clientId = asId(id, 'El cliente');
  const { rows } = await db.query('SELECT * FROM clients WHERE id = $1', [clientId]);
  const client = rows[0];
  if (!client) throw httpError(404, 'El cliente no existe.');
  const intakes = await db.query(
    `SELECT i.id, i.ticket_number, i.received_at, i.ownership, i.net_lb, i.net_qq, i.moisture_percent, i.status,
            v.name AS variety_name, p.name AS process_name
     FROM intakes i
     JOIN varieties v ON v.id = i.variety_id
     JOIN process_types p ON p.id = i.process_type_id
     WHERE i.client_id = $1
     ORDER BY i.received_at DESC LIMIT 40`,
    [clientId],
  );
  const formulas = await db.query(
    `SELECT id, code, name, status, deadline_at, created_at,
            ROUND(EXTRACT(EPOCH FROM (deadline_at - now())) / 3600.0, 1) AS hours_remaining
     FROM formulas WHERE client_id = $1
     ORDER BY created_at DESC LIMIT 40`,
    [clientId],
  );
  const orders = await db.query(
    `SELECT o.id, o.order_number, o.status, o.subtotal, o.created_at,
            COALESCE(SUM(i.weight_lb), 0) AS weight_lb
     FROM sales_orders o
     LEFT JOIN sales_order_items i ON i.order_id = o.id
     WHERE o.client_id = $1
     GROUP BY o.id
     ORDER BY o.created_at DESC LIMIT 40`,
    [clientId],
  );
  const activeIntakes = intakes.rows.filter((row) => row.status === 'activo');
  const openFormulas = formulas.rows.filter((row) => row.status !== 'entregado');
  const confirmed = orders.rows.filter((row) => row.status !== 'anulada');
  return {
    client,
    intakes: intakes.rows,
    formulas: formulas.rows,
    orders: orders.rows,
    totals: {
      intakes: activeIntakes.length,
      net_qq: round(activeIntakes.reduce((total, row) => total + Number(row.net_qq || 0), 0), 3),
      open_formulas: openFormulas.length,
      orders: confirmed.length,
      sales: round(confirmed.reduce((total, row) => total + Number(row.subtotal || 0), 0), 2),
    },
  };
}

export async function readPool(work) {
  return work({ query });
}
