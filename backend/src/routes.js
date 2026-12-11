import { Router } from 'express';
import { allow, requireAuth, signUser } from './auth.js';
import { getPool, withTx } from './db.js';
import {
  analysis,
  annulIntake,
  authenticate,
  createClient,
  createCost,
  createEmployee,
  createFormula,
  createIntake,
  createNamed,
  createQuality,
  createRoast,
  createSale,
  createUser,
  clientProfile,
  dashboard,
  deleteCost,
  employeeProfile,
  getIntake,
  getSale,
  getSettings,
  inventorySnapshot,
  listClients,
  listCosts,
  listEmployees,
  listFormulas,
  listIntakes,
  listNamed,
  listPayroll,
  listQuality,
  listRoasts,
  listSales,
  listUsers,
  previewPayroll,
  publicUser,
  reportHumedad,
  reportPergamino,
  reportTostado,
  savePayroll,
  setLotPrice,
  setNamedActive,
  transformLot,
  updateClient,
  updateEmployee,
  updateFormula,
  updateSaleStatus,
  updateSettings,
  updateUser,
} from './domain.js';
import { asyncRoute } from './http.js';
import { formatDate, formatDateTime, formatDateTimeCompact, formatMoney, formatQty } from './format.js';
import { connectScale, disconnectScale, getScaleState, listSerialPorts } from './scale/bridge.js';
import { buildPdf } from './services/pdf.js';
import { buildXlsx } from './services/xlsx.js';

const PDF = 'application/pdf';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export const api = Router();

api.get('/health', asyncRoute(async (req, res) => {
  await getPool().query('SELECT 1');
  res.json({ ok: true, service: 'creativa-beneficio' });
}));

api.post('/auth/login', asyncRoute(async (req, res) => {
  const user = await authenticate(getPool(), req.body.username, req.body.password);
  res.json({ token: signUser(user), user });
}));

api.use(requireAuth);

api.get('/auth/me', asyncRoute(async (req, res) => {
  const { rows } = await getPool().query('SELECT id, full_name, username, role, active FROM users WHERE id = $1 AND active', [req.user.id]);
  if (!rows[0]) return res.status(401).json({ error: 'El usuario ya no está activo.' });
  res.json({ user: publicUser(rows[0]) });
}));

api.get('/catalogs', asyncRoute(async (req, res) => {
  const db = getPool();
  res.json({
    varieties: await listNamed(db, 'varieties'),
    processes: await listNamed(db, 'process_types'),
    packaging: await listNamed(db, 'packaging_types'),
    settings: await getSettings(db),
  });
}));

api.get('/dashboard', asyncRoute(async (req, res) => {
  res.json(await dashboard(getPool()));
}));

api.get('/analysis', allow('analisis'), asyncRoute(async (req, res) => {
  res.json(await analysis(getPool(), req.query));
}));

api.get('/settings', asyncRoute(async (req, res) => res.json(await getSettings(getPool()))));
api.patch('/settings', allow('ajustes'), asyncRoute(async (req, res) => {
  res.json(await withTx((db) => updateSettings(db, req.body)));
}));

api.get('/users', allow('usuarios'), asyncRoute(async (req, res) => res.json(await listUsers(getPool()))));
api.post('/users', allow('usuarios'), asyncRoute(async (req, res) => {
  res.status(201).json(await withTx((db) => createUser(db, req.body)));
}));
api.patch('/users/:id', allow('usuarios'), asyncRoute(async (req, res) => {
  res.json(await withTx((db) => updateUser(db, req.params.id, req.body)));
}));

for (const [path, table] of [['/varieties', 'varieties'], ['/processes', 'process_types'], ['/packaging', 'packaging_types']]) {
  const moduleName = path === '/packaging' ? 'empaque' : 'ingreso';
  api.get(path, allow('ingreso', 'empaque', 'ventas', 'inventario'), asyncRoute(async (req, res) => {
    res.json(await listNamed(getPool(), table));
  }));
  api.post(path, allow(moduleName), asyncRoute(async (req, res) => {
    res.status(201).json(await withTx((db) => createNamed(db, table, req.body)));
  }));
  api.patch(`${path}/:id`, allow(moduleName), asyncRoute(async (req, res) => {
    res.json(await withTx((db) => setNamedActive(db, table, req.params.id, req.body.active)));
  }));
}

api.get('/clients', allow('clientes', 'ventas', 'ingreso'), asyncRoute(async (req, res) => {
  res.json(await listClients(getPool(), req.query.q || ''));
}));
api.post('/clients', allow('clientes'), asyncRoute(async (req, res) => {
  res.status(201).json(await withTx((db) => createClient(db, req.body)));
}));
api.get('/clients/:id/profile', allow('clientes', 'ventas'), asyncRoute(async (req, res) => {
  res.json(await clientProfile(getPool(), req.params.id));
}));
api.patch('/clients/:id', allow('clientes'), asyncRoute(async (req, res) => {
  res.json(await withTx((db) => updateClient(db, req.params.id, req.body)));
}));

api.get('/intakes', allow('ingreso', 'inventario'), asyncRoute(async (req, res) => res.json(await listIntakes(getPool()))));
api.post('/intakes', allow('ingreso'), asyncRoute(async (req, res) => {
  res.status(201).json(await withTx((db) => createIntake(db, req.body, req.user.id)));
}));
api.post('/intakes/:id/annul', allow('ingreso'), asyncRoute(async (req, res) => {
  res.json(await withTx((db) => annulIntake(db, req.params.id)));
}));

api.get('/formulas', allow('formulas'), asyncRoute(async (req, res) => res.json(await listFormulas(getPool()))));
api.post('/formulas', allow('formulas'), asyncRoute(async (req, res) => {
  res.status(201).json(await withTx((db) => createFormula(db, req.body, req.user.id)));
}));
api.patch('/formulas/:id', allow('formulas'), asyncRoute(async (req, res) => {
  res.json(await withTx((db) => updateFormula(db, req.params.id, req.body)));
}));

api.get('/roasts', allow('tostado'), asyncRoute(async (req, res) => res.json(await listRoasts(getPool()))));
api.post('/roasts', allow('tostado'), asyncRoute(async (req, res) => {
  res.status(201).json(await withTx((db) => createRoast(db, req.body, req.user.id)));
}));

api.get('/inventory', allow('inventario', 'maquila', 'ventas', 'calidad'), asyncRoute(async (req, res) => {
  res.json(await inventorySnapshot(getPool(), req.query));
}));
api.post('/inventory/:id/transform', allow('inventario', 'ingreso'), asyncRoute(async (req, res) => {
  res.status(201).json(await withTx((db) => transformLot(db, req.params.id, req.body, req.user.id)));
}));
api.patch('/inventory/:id/prices', allow('maquila_precios'), asyncRoute(async (req, res) => {
  res.json(await withTx((db) => setLotPrice(db, req.params.id, req.body)));
}));

api.get('/quality', allow('calidad', 'inventario'), asyncRoute(async (req, res) => res.json(await listQuality(getPool()))));
api.post('/quality', allow('calidad'), asyncRoute(async (req, res) => {
  res.status(201).json(await withTx((db) => createQuality(db, req.body, req.user.id)));
}));

api.get('/sales', allow('ventas'), asyncRoute(async (req, res) => res.json(await listSales(getPool()))));
api.get('/sales/:id', allow('ventas'), asyncRoute(async (req, res) => res.json(await getSale(getPool(), req.params.id))));
api.post('/sales', allow('ventas'), asyncRoute(async (req, res) => {
  res.status(201).json(await withTx((db) => createSale(db, req.body, req.user.id)));
}));
api.patch('/sales/:id', allow('ventas'), asyncRoute(async (req, res) => {
  res.json(await withTx((db) => updateSaleStatus(db, req.params.id, req.body.status)));
}));

api.get('/costs', allow('costos'), asyncRoute(async (req, res) => res.json(await listCosts(getPool()))));
api.post('/costs', allow('costos'), asyncRoute(async (req, res) => {
  res.status(201).json(await withTx((db) => createCost(db, req.body)));
}));
api.delete('/costs/:id', allow('costos'), asyncRoute(async (req, res) => {
  res.json(await withTx((db) => deleteCost(db, req.params.id)));
}));

api.get('/employees', allow('planillas'), asyncRoute(async (req, res) => res.json(await listEmployees(getPool()))));
api.post('/employees', allow('planillas'), asyncRoute(async (req, res) => {
  res.status(201).json(await withTx((db) => createEmployee(db, req.body)));
}));
api.get('/employees/:id/profile', allow('planillas'), asyncRoute(async (req, res) => {
  res.json(await employeeProfile(getPool(), req.params.id));
}));
api.patch('/employees/:id', allow('planillas'), asyncRoute(async (req, res) => {
  res.json(await withTx((db) => updateEmployee(db, req.params.id, req.body)));
}));
api.get('/payroll', allow('planillas'), asyncRoute(async (req, res) => res.json(await listPayroll(getPool(), req.query.month || ''))));
api.post('/payroll/preview', allow('planillas'), asyncRoute(async (req, res) => {
  res.json(await previewPayroll(getPool(), req.body));
}));
api.post('/payroll', allow('planillas'), asyncRoute(async (req, res) => {
  res.status(201).json(await withTx((db) => savePayroll(db, req.body)));
}));

api.get('/reports/pergamino', allow('reportes'), asyncRoute(async (req, res) => res.json(await reportPergamino(getPool(), req.query))));
api.get('/reports/tostado', allow('reportes'), asyncRoute(async (req, res) => res.json(await reportTostado(getPool(), req.query))));
api.get('/reports/humedad', allow('reportes'), asyncRoute(async (req, res) => res.json(await reportHumedad(getPool(), req.query))));

api.get('/scale/status', allow('ingreso', 'tostado'), asyncRoute(async (req, res) => res.json(getScaleState())));
api.get('/scale/ports', allow('ingreso', 'tostado'), asyncRoute(async (req, res) => res.json(await listSerialPorts())));
api.post('/scale/connect', allow('ingreso', 'tostado'), asyncRoute(async (req, res) => res.json(await connectScale(req.body || {}))));
api.post('/scale/disconnect', allow('ingreso', 'tostado'), asyncRoute(async (req, res) => res.json(await disconnectScale())));

api.get('/exports/intakes', allow('ingreso'), asyncRoute(async (req, res) => {
  const rows = (await listIntakes(getPool())).map(intakeRow);
  await exportTable(res, req, 'ingresos-de-cafe', 'Ingresos de café', intakeColumns(), rows);
}));

api.get('/exports/intakes/:id', allow('ingreso'), asyncRoute(async (req, res) => {
  const row = await getIntake(getPool(), req.params.id);
  await exportForm(res, req, `formulario-${row.ticket_number}`, 'Formulario de ingreso de café', [
    ['Ticket / No. de peso', row.ticket_number],
    ['Estado', row.status],
    ['Servicio de maquila', row.is_maquila ? 'Sí' : 'No'],
    ['Pertenencia', row.ownership],
    ['Cliente', row.client_name || '—'],
    ['Productor', row.producer_name || '—'],
    ['Teléfono', row.phone],
    ['Variedad', row.variety_name],
    ['Proceso', row.process_name],
    ['Etapa', row.stage],
    ['Tueste', row.roast_mode === 'gramos' ? `${formatQty(row.roast_grams, 1)} g` : `${formatQty(row.grind_percent, 1)} % molienda`],
    ['Empaque', row.packaging_name || '—'],
    ['Peso bruto', `${formatQty(row.gross_lb, 3)} lb`],
    ['Tara', `${formatQty(row.tare_lb, 3)} lb`],
    ['Peso neto', `${formatQty(row.net_lb, 3)} lb`],
    ['Peso neto', `${formatQty(row.net_qq, 3)} qq`],
    ['Humedad', row.moisture_percent == null ? '—' : `${formatQty(row.moisture_percent, 2)} %`],
    ['Origen del peso', row.scale_source],
    ['Puerto COM', row.com_port || '—'],
    ['Lote', row.lot_code || '—'],
    ['Recibido', formatDateTime(row.received_at)],
    ['Notas', row.notes || '—'],
  ]);
}));

api.get('/exports/formulas', allow('formulas'), asyncRoute(async (req, res) => {
  const settings = await getSettings(getPool());
  const rows = (await listFormulas(getPool())).map((row) => ({
    codigo: row.code,
    nombre: row.name,
    cliente: row.client_name || '',
    ticket: row.ticket_number || '',
    estado: row.status,
    plazo: row.time_status,
    limite: formatDateTimeCompact(row.deadline_at),
    horas: row.hours_remaining,
  }));
  await exportTable(res, req, 'formulas', 'Fórmulas de transformación', [
    { header: 'Código', key: 'codigo', width: 16 },
    { header: 'Fórmula', key: 'nombre', width: 28 },
    { header: 'Cliente', key: 'cliente', width: 24 },
    { header: 'Ingreso', key: 'ticket', width: 16 },
    { header: 'Estado', key: 'estado', width: 14 },
    { header: 'Plazo', key: 'plazo', width: 14 },
    { header: 'Límite', key: 'limite', width: 22 },
    { header: 'Horas', key: 'horas', width: 10 },
  ], rows, `Tiempo máximo de entrega al cliente: ${settings.delivery_hours} horas.`);
}));

api.get('/exports/roasts', allow('tostado'), asyncRoute(async (req, res) => {
  const rows = (await listRoasts(getPool())).map((row) => ({
    envio: row.shipment_number,
    fecha: formatDateTimeCompact(row.roasted_at),
    origen: row.source_code,
    destino: row.output_code,
    variedad: row.variety_name || '',
    entrada: Number(row.weight_in_lb),
    salida: Number(row.weight_out_lb),
    qq: Number(row.weight_out_qq),
    rendimiento: Number(row.yield_percent),
    humedad: row.moisture_percent ?? '',
  }));
  await exportTable(res, req, 'tostado', 'Registro de tostado', [
    { header: 'Proceso de envío', key: 'envio', width: 20 },
    { header: 'Fecha', key: 'fecha', width: 20 },
    { header: 'Lote origen', key: 'origen', width: 16 },
    { header: 'Lote tostado', key: 'destino', width: 16 },
    { header: 'Variedad', key: 'variedad', width: 16 },
    { header: 'Entrada lb', key: 'entrada', width: 14, qty: true },
    { header: 'Salida lb', key: 'salida', width: 14, qty: true },
    { header: 'Salida qq', key: 'qq', width: 12, qty: true },
    { header: 'Rendimiento %', key: 'rendimiento', width: 16 },
    { header: 'Humedad %', key: 'humedad', width: 12 },
  ], rows);
}));

api.get('/exports/inventory', allow('inventario'), asyncRoute(async (req, res) => {
  const snapshot = await inventorySnapshot(getPool(), req.query);
  const rows = snapshot.lots.map((row) => ({
    lote: row.lot_code,
    ticket: row.ticket_number || '',
    pertenencia: row.ownership,
    etapa: row.stage,
    variedad: row.variety_name || '',
    neto_lb: Number(row.net_lb),
    neto_qq: Number(row.net_qq),
    disponible_lb: Number(row.available_lb),
    disponible_qq: Number(row.available_qq),
    precio_qq: row.price_per_qq ?? '',
    precio_lb: row.price_per_lb ?? '',
  }));
  await exportTable(res, req, 'inventario', 'Inventario del beneficio', [
    { header: 'Lote', key: 'lote', width: 14 },
    { header: 'Ticket', key: 'ticket', width: 16 },
    { header: 'Pertenencia', key: 'pertenencia', width: 14 },
    { header: 'Etapa', key: 'etapa', width: 16 },
    { header: 'Variedad', key: 'variedad', width: 16 },
    { header: 'Neto lb', key: 'neto_lb', width: 12, qty: true },
    { header: 'Neto qq', key: 'neto_qq', width: 12, qty: true },
    { header: 'Disponible lb', key: 'disponible_lb', width: 14, qty: true },
    { header: 'Disponible qq', key: 'disponible_qq', width: 14, qty: true },
    { header: 'Precio qq', key: 'precio_qq', width: 12, money: true },
    { header: 'Precio lb', key: 'precio_lb', width: 12, money: true },
  ], rows, `Peso neto ingresado: ${formatQty(snapshot.summary.net_qq, 3)} qq. Maquila ${formatQty(snapshot.summary.maquila_qq, 3)} qq · Propio ${formatQty(snapshot.summary.propio_qq, 3)} qq.`);
}));

api.get('/exports/quality', allow('calidad'), asyncRoute(async (req, res) => {
  const data = await listQuality(getPool());
  const rows = data.analyses.map((row) => ({
    fecha: formatDateTimeCompact(row.created_at),
    lote: row.lot_code,
    variedad: row.variety_name || '',
    etapa: row.stage,
    calidad: Number(row.quality_percent),
    catacion: row.cupping_score ?? '',
    humedad: row.moisture_percent ?? '',
    notas: row.notes || '',
  }));
  await exportTable(res, req, 'analisis-de-calidad', 'Análisis de calidad', [
    { header: 'Fecha', key: 'fecha', width: 20 },
    { header: 'Lote', key: 'lote', width: 14 },
    { header: 'Variedad', key: 'variedad', width: 16 },
    { header: 'Etapa', key: 'etapa', width: 16 },
    { header: 'Calidad %', key: 'calidad', width: 12 },
    { header: 'Catación', key: 'catacion', width: 12 },
    { header: 'Humedad %', key: 'humedad', width: 12 },
    { header: 'Notas', key: 'notas', width: 36 },
  ], rows, `Referencia de existencias — Trilla ${formatQty(data.reference.trilla.available_qq, 3)} qq · Tostado ${formatQty(data.reference.tostado.available_qq, 3)} qq · Almacenamiento ${formatQty(data.reference.almacenamiento.available_qq, 3)} qq.`);
}));

api.get('/exports/sales/:id', allow('ventas'), asyncRoute(async (req, res) => {
  const sale = await getSale(getPool(), req.params.id);
  const rows = sale.items.map((item) => ({
    lote: item.lot_code,
    variedad: item.variety_name || '',
    empaque: item.packaging_name || '',
    bultos: item.packages,
    lb: Number(item.weight_lb),
    qq: Number(item.weight_qq),
    precio: Number(item.unit_price_lb),
    total: Number(item.line_total),
  }));
  await exportTable(res, req, sale.order_number, `Orden de venta ${sale.order_number}`, [
    { header: 'Lote', key: 'lote', width: 14 },
    { header: 'Variedad', key: 'variedad', width: 16 },
    { header: 'Empaque', key: 'empaque', width: 18 },
    { header: 'Bultos', key: 'bultos', width: 10 },
    { header: 'Libras', key: 'lb', width: 12, qty: true },
    { header: 'Quintales', key: 'qq', width: 12, qty: true },
    { header: 'Precio lb', key: 'precio', width: 12, money: true },
    { header: 'Total', key: 'total', width: 14, money: true },
  ], rows, `Cliente: ${sale.client_name}. Empaque: ${sale.packaging_notes || '—'}. Total ${formatMoney(sale.subtotal)}.`);
}));

const STAGE_LABEL = {
  pergamino: 'Pergamino',
  trilla: 'Trilla',
  tostado: 'Tostado',
  almacenamiento: 'Almacenamiento',
};

api.get('/exports/analysis', allow('analisis'), asyncRoute(async (req, res) => {
  const report = await analysis(getPool(), req.query);
  const k = report.kpis;
  const stamp = `${report.period.from}_${report.period.to}`;
  const periodLabel = `${formatDate(report.period.from)} al ${formatDate(report.period.to)}`;
  const dash = '—';
  const resumeRows = [
    { indicador: 'Ingresos', valor: String(k.intakes) },
    { indicador: 'Café neto', valor: `${formatQty(k.net_qq, 3)} qq` },
    { indicador: 'Maquila', valor: `${formatQty(k.maquila_qq, 3)} qq` },
    { indicador: 'Propio', valor: `${formatQty(k.propio_qq, 3)} qq` },
    { indicador: 'Humedad promedio de ingreso', valor: k.moisture == null ? dash : `${formatQty(k.moisture, 2)} %` },
    { indicador: 'Tuestes', valor: String(k.roasts) },
    { indicador: 'Rendimiento de tueste', valor: `${formatQty(k.yield, 2)} %` },
    { indicador: 'Merma de tueste', valor: `${formatQty(k.loss_lb, 2)} lb` },
    { indicador: 'Órdenes', valor: String(k.orders) },
    { indicador: 'Ventas', valor: formatMoney(k.sales) },
    { indicador: 'Costos del periodo', valor: formatMoney(k.costs) },
    { indicador: 'Ventas menos costos', valor: formatMoney(k.margin) },
    { indicador: 'Planilla bruta', valor: formatMoney(k.payroll_gross) },
    { indicador: 'IGSS laboral', valor: formatMoney(k.payroll_igss) },
    { indicador: 'Líquido de planilla', valor: formatMoney(k.payroll_net) },
    { indicador: 'Análisis de calidad', valor: String(k.quality_n) },
    { indicador: 'Calidad promedio', valor: k.quality == null ? dash : `${formatQty(k.quality, 2)} %` },
    { indicador: 'Puntaje de taza', valor: k.cupping == null ? dash : formatQty(k.cupping, 2) },
    { indicador: 'Fórmulas', valor: String(k.formulas) },
    { indicador: 'Fórmulas abiertas', valor: String(k.formulas_open) },
    { indicador: 'Fórmulas fuera de 48 h', valor: String(k.formulas_overdue) },
    { indicador: 'Existencia disponible', valor: `${formatQty(report.stock.available_qq, 3)} qq` },
  ];
  if (req.query.format === 'xlsx') {
    sendFile(res, await buildXlsx({
      title: 'Análisis y estadísticas',
      sheets: [
        { sheetName: 'Resumen', title: `Análisis ${periodLabel}`, columns: [{ header: 'Indicador', key: 'indicador', width: 36 }, { header: 'Valor', key: 'valor', width: 24 }], rows: resumeRows },
        { sheetName: 'Movimiento', title: 'Café ingresado', columns: [{ header: 'Fecha', key: 'label', width: 14 }, { header: 'Quintales', key: 'net_qq', width: 16, qty: true }], rows: report.series.map((row) => ({ label: row.label, net_qq: Number(row.net_qq) })) },
        { sheetName: 'Variedades', title: 'Variedades ingresadas', columns: [{ header: 'Variedad', key: 'name', width: 24 }, { header: 'Ingresos', key: 'n', width: 14 }, { header: 'Quintales', key: 'net_qq', width: 16, qty: true }], rows: report.varieties },
        { sheetName: 'Clientes', title: 'Ventas por cliente', columns: [{ header: 'Cliente', key: 'name', width: 28 }, { header: 'Órdenes', key: 'n', width: 12 }, { header: 'Total', key: 'total', width: 16, money: true }], rows: report.clients },
        { sheetName: 'Existencias', title: 'Existencia al generar el informe', columns: [{ header: 'Etapa', key: 'etapa', width: 22 }, { header: 'Disponible qq', key: 'available_qq', width: 18, qty: true }, { header: 'Disponible lb', key: 'available_lb', width: 18, qty: true }], rows: report.stages.map((row) => ({ etapa: STAGE_LABEL[row.stage] || row.stage, available_qq: row.available_qq, available_lb: row.available_lb })) },
      ],
    }), `analisis-${stamp}.xlsx`, XLSX);
    return;
  }
  sendFile(res, await buildPdf({
    title: 'Análisis y estadísticas',
    subtitle: periodLabel,
    note: 'Costos y planilla cubren los meses calendario que toca el periodo. La existencia por etapa es la disponible al generar el informe.',
    kpis: [
      { label: 'Café ingresado', value: `${formatQty(k.net_qq, 3)} qq` },
      { label: 'Maquila', value: `${formatQty(k.maquila_qq, 3)} qq` },
      { label: 'Propio', value: `${formatQty(k.propio_qq, 3)} qq` },
      { label: 'Rendimiento', value: `${formatQty(k.yield, 2)} %` },
      { label: 'Ventas', value: formatMoney(k.sales) },
      { label: 'Costos', value: formatMoney(k.costs) },
      { label: 'Margen', value: formatMoney(k.margin) },
      { label: 'Fuera de 48 h', value: String(k.formulas_overdue) },
    ],
    sections: [
      { title: 'Resumen del periodo', columns: [{ header: 'Indicador', key: 'indicador', width: 28 }, { header: 'Valor', key: 'valor', width: 18 }], rows: resumeRows },
      { title: report.bucket === 'week' ? 'Ingreso por semana' : 'Ingreso por día', columns: [{ header: 'Fecha', key: 'label', width: 12 }, { header: 'Quintales', key: 'qq', width: 14 }], rows: report.series.map((row) => ({ label: row.label, qq: formatQty(row.net_qq, 3) })) },
      { title: 'Variedades', columns: [{ header: 'Variedad', key: 'name', width: 20 }, { header: 'Ingresos', key: 'n', width: 12 }, { header: 'Quintales', key: 'qq', width: 14 }], rows: report.varieties.map((row) => ({ name: row.name, n: row.n, qq: formatQty(row.net_qq, 3) })) },
      { title: 'Ventas por cliente', columns: [{ header: 'Cliente', key: 'name', width: 24 }, { header: 'Órdenes', key: 'n', width: 12 }, { header: 'Total', key: 'total', width: 16 }], rows: report.clients.map((row) => ({ name: row.name, n: row.n, total: formatMoney(row.total) })) },
      { title: 'Existencia disponible', columns: [{ header: 'Etapa', key: 'etapa', width: 18 }, { header: 'Quintales', key: 'qq', width: 14 }, { header: 'Libras', key: 'lb', width: 14 }], rows: report.stages.map((row) => ({ etapa: STAGE_LABEL[row.stage] || row.stage, qq: formatQty(row.available_qq, 3), lb: formatQty(row.available_lb, 2) })) },
    ],
  }), `analisis-${stamp}.pdf`, PDF);
}));

api.get('/exports/reports/:kind', allow('reportes'), asyncRoute(async (req, res) => {
  const kind = req.params.kind;
  if (kind === 'pergamino') {
    const rows = (await reportPergamino(getPool(), req.query)).map((row) => ({
      lote: row.lot_code,
      ticket: row.ticket_number || '',
      pertenencia: row.ownership,
      variedad: row.variety_name || '',
      proceso: row.process_name || '',
      neto_qq: Number(row.net_qq),
      disponible_qq: Number(row.available_qq),
      humedad: row.moisture_percent ?? '',
      fecha: formatDateTimeCompact(row.created_at),
    }));
    await exportTable(res, req, 'reporte-pergamino', 'Reporte de pergamino', [
      { header: 'Lote', key: 'lote', width: 14 },
      { header: 'Ticket', key: 'ticket', width: 16 },
      { header: 'Pertenencia', key: 'pertenencia', width: 14 },
      { header: 'Variedad', key: 'variedad', width: 16 },
      { header: 'Proceso', key: 'proceso', width: 14 },
      { header: 'Neto qq', key: 'neto_qq', width: 12, qty: true },
      { header: 'Disponible qq', key: 'disponible_qq', width: 16, qty: true },
      { header: 'Humedad %', key: 'humedad', width: 12 },
      { header: 'Fecha', key: 'fecha', width: 20 },
    ], rows);
    return;
  }
  if (kind === 'tostado') {
    const rows = (await reportTostado(getPool(), req.query)).map((row) => ({
      envio: row.shipment_number,
      fecha: formatDateTimeCompact(row.roasted_at),
      variedad: row.variety_name || '',
      entrada: Number(row.weight_in_lb),
      salida: Number(row.weight_out_lb),
      qq: Number(row.weight_out_qq),
      rendimiento: Number(row.yield_percent),
      humedad: row.moisture_percent ?? '',
    }));
    await exportTable(res, req, 'reporte-tostado', 'Reporte de tostado', [
      { header: 'Proceso de envío', key: 'envio', width: 20 },
      { header: 'Fecha', key: 'fecha', width: 20 },
      { header: 'Variedad', key: 'variedad', width: 16 },
      { header: 'Entrada lb', key: 'entrada', width: 14, qty: true },
      { header: 'Salida lb', key: 'salida', width: 14, qty: true },
      { header: 'Salida qq', key: 'qq', width: 12, qty: true },
      { header: 'Rendimiento %', key: 'rendimiento', width: 16 },
      { header: 'Humedad %', key: 'humedad', width: 12 },
    ], rows);
    return;
  }
  if (kind === 'humedad') {
    const rows = (await reportHumedad(getPool(), req.query)).map((row) => ({
      origen: row.origen,
      referencia: row.referencia,
      detalle: row.detalle || '',
      humedad: Number(row.humedad),
      qq: Number(row.qq),
      fecha: formatDateTimeCompact(row.fecha),
    }));
    await exportTable(res, req, 'reporte-humedad', 'Reporte de humedad', [
      { header: 'Origen', key: 'origen', width: 14 },
      { header: 'Referencia', key: 'referencia', width: 18 },
      { header: 'Detalle', key: 'detalle', width: 18 },
      { header: 'Humedad %', key: 'humedad', width: 12 },
      { header: 'Quintales', key: 'qq', width: 12, qty: true },
      { header: 'Fecha', key: 'fecha', width: 20 },
    ], rows);
    return;
  }
  res.status(404).json({ error: 'El reporte solicitado no existe.' });
}));

api.get('/exports/costs', allow('costos'), asyncRoute(async (req, res) => {
  const data = await listCosts(getPool());
  const rows = data.costs.map((row) => ({
    mes: formatDate(row.period_month),
    categoria: row.category,
    descripcion: row.description,
    monto: Number(row.amount),
    notas: row.notes || '',
  }));
  await exportTable(res, req, 'costos-fijos', 'Costos fijos del beneficio', [
    { header: 'Mes', key: 'mes', width: 16 },
    { header: 'Categoría', key: 'categoria', width: 22 },
    { header: 'Descripción', key: 'descripcion', width: 32 },
    { header: 'Monto', key: 'monto', width: 14, money: true },
    { header: 'Notas', key: 'notas', width: 28 },
  ], rows);
}));

api.get('/exports/payroll', allow('planillas'), asyncRoute(async (req, res) => {
  const rows = (await listPayroll(getPool(), req.query.month || '')).map((row) => ({
    mes: formatDate(row.period_month),
    nombre: `${row.first_name} ${row.last_name}`,
    dpi: row.dpi,
    sueldo: Number(row.base_salary),
    horas: Number(row.overtime_hours),
    extras: Number(row.overtime_amount),
    devengado: Number(row.gross_amount),
    igss: Number(row.igss_laboral),
    patronal: Number(row.igss_patronal),
    liquido: Number(row.net_amount),
  }));
  await exportTable(res, req, 'planilla', 'Planilla y horas extras', [
    { header: 'Mes', key: 'mes', width: 16 },
    { header: 'Trabajador', key: 'nombre', width: 28 },
    { header: 'DPI', key: 'dpi', width: 18 },
    { header: 'Sueldo', key: 'sueldo', width: 12, money: true },
    { header: 'Horas extra', key: 'horas', width: 12 },
    { header: 'Monto extra', key: 'extras', width: 14, money: true },
    { header: 'Devengado', key: 'devengado', width: 14, money: true },
    { header: 'IGSS laboral', key: 'igss', width: 14, money: true },
    { header: 'IGSS patronal', key: 'patronal', width: 14, money: true },
    { header: 'Líquido', key: 'liquido', width: 14, money: true },
  ], rows, 'IGSS laboral calculado sobre el total devengado con la tasa configurada. Referencia inicial: 4.83% laboral y 12.67% patronal.');
}));

function intakeColumns() {
  return [
    { header: 'Ticket', key: 'ticket', width: 16 },
    { header: 'Fecha', key: 'fecha', width: 20 },
    { header: 'Maquila', key: 'maquila', width: 12 },
    { header: 'Productor', key: 'productor', width: 22 },
    { header: 'Teléfono', key: 'telefono', width: 14 },
    { header: 'Variedad', key: 'variedad', width: 14 },
    { header: 'Proceso', key: 'proceso', width: 14 },
    { header: 'Tueste', key: 'tueste', width: 16 },
    { header: 'Empaque', key: 'empaque', width: 18 },
    { header: 'Neto lb', key: 'neto_lb', width: 12, qty: true },
    { header: 'Neto qq', key: 'neto_qq', width: 12, qty: true },
    { header: 'Humedad %', key: 'humedad', width: 12 },
  ];
}

function intakeRow(row) {
  return {
    ticket: row.ticket_number,
    fecha: formatDateTimeCompact(row.received_at),
    maquila: row.is_maquila ? 'Sí' : 'No',
    productor: row.producer_name || '',
    telefono: row.phone,
    variedad: row.variety_name,
    proceso: row.process_name,
    tueste: row.roast_mode === 'gramos' ? `${row.roast_grams} g` : `${row.grind_percent} %`,
    empaque: row.packaging_name || '',
    neto_lb: Number(row.net_lb),
    neto_qq: Number(row.net_qq),
    humedad: row.moisture_percent ?? '',
  };
}

async function exportTable(res, req, filename, title, columns, rows, note) {
  if (req.query.format === 'xlsx') {
    sendFile(res, await buildXlsx({ title, sheetName: title, columns, rows }), `${filename}.xlsx`, XLSX);
    return;
  }
  sendFile(res, await buildPdf({ title, subtitle: 'Creativa Coffee Roasters', table: { columns, rows }, note }), `${filename}.pdf`, PDF);
}

async function exportForm(res, req, filename, title, meta) {
  if (req.query.format === 'xlsx') {
    sendFile(res, await buildXlsx({
      title,
      sheetName: 'Formulario',
      columns: [{ header: 'Campo', key: 'campo', width: 28 }, { header: 'Valor', key: 'valor', width: 42 }],
      rows: meta.map(([campo, valor]) => ({ campo, valor })),
    }), `${filename}.xlsx`, XLSX);
    return;
  }
  sendFile(res, await buildPdf({ title, subtitle: 'Creativa Coffee Roasters', meta }), `${filename}.pdf`, PDF);
}

function sendFile(res, buffer, filename, mime) {
  res.setHeader('Content-Type', mime);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(buffer);
}
