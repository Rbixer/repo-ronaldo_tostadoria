import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.QA_DATABASE_URL || 'postgres://creativa:creativa@localhost:54329/creativa_qa';
process.env.JWT_SECRET = 'qa-secret';

const maintenance = new pg.Client({ connectionString: 'postgres://creativa:creativa@localhost:54329/creativa' });
await maintenance.connect();
const existing = await maintenance.query('SELECT 1 FROM pg_database WHERE datname = $1', ['creativa_qa']);
if (!existing.rowCount) await maintenance.query('CREATE DATABASE creativa_qa');
await maintenance.end();

const { default: request } = await import('supertest');
const { app } = await import('../src/app.js');
const { prepareDatabase } = await import('../src/setup.js');
const { closePool } = await import('../src/db.js');

function binary(res, callback) {
  const chunks = [];
  res.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
  res.on('end', () => callback(null, Buffer.concat(chunks)));
}

async function download(url, token) {
  const response = await request(app).get(url).set('Authorization', token).buffer(true).parse(binary);
  assert.equal(response.status, 200, `${url} respondió ${response.status}`);
  return response.body;
}

test('flujo operativo, permisos y documentos del beneficio', async () => {
  const checks = [];
  const mark = (name) => checks.push(name);
  try {
    await prepareDatabase({ reset: true });
    mark('Base de pruebas recreada');

    const denied = await request(app).post('/api/auth/login').send({ username: 'admin', password: 'incorrecta' });
    assert.equal(denied.status, 401);
    mark('Credencial incorrecta rechazada');

    const adminLogin = await request(app).post('/api/auth/login').send({ username: 'admin', password: 'Creativa2026!' });
    assert.equal(adminLogin.status, 200);
    assert.ok(adminLogin.body.user.modules.includes('planillas'));
    const admin = `Bearer ${adminLogin.body.token}`;
    mark('Administrador autenticado con acceso total');

    const operatorLogin = await request(app).post('/api/auth/login').send({ username: 'operador', password: 'Operador2026!' });
    assert.equal(operatorLogin.status, 200, operatorLogin.body.error);
    const operator = `Bearer ${operatorLogin.body.token}`;
    const forbidden = await request(app).get('/api/payroll').set('Authorization', operator);
    assert.equal(forbidden.status, 403);
    mark('Operador sin acceso a planillas');

    const catalogs = await request(app).get('/api/catalogs').set('Authorization', admin);
    assert.equal(catalogs.status, 200);
    const variety = catalogs.body.varieties.find((item) => item.name === 'Caturra');
    const process = catalogs.body.processes.find((item) => item.name === 'Lavado');
    const packaging = catalogs.body.packaging.find((item) => item.name === 'Bolsa 1 lb');
    assert.equal(Number(catalogs.body.settings.delivery_hours), 48);
    assert.equal(Number(catalogs.body.settings.qq_to_lb), 100);
    assert.equal(Number(catalogs.body.settings.igss_laboral_rate), 0.0483);

    const createdVariety = await request(app).post('/api/varieties').set('Authorization', admin).send({ name: 'Variedad QA' });
    assert.equal(createdVariety.status, 201);
    mark('Variedad nueva agregada desde el formulario');

    const client = await request(app).post('/api/clients').set('Authorization', admin).send({
      name: 'Cliente QA Beneficio', phone: '55554444', nit: '9988776-5',
    });
    assert.equal(client.status, 201);
    const found = await request(app).get('/api/clients?q=QA%20Beneficio').set('Authorization', admin);
    assert.ok(found.body.some((item) => item.id === client.body.id));
    mark('Cliente creado y localizado por búsqueda');

    const scale = await request(app).post('/api/scale/connect').set('Authorization', admin).send({ mode: 'simulator', unit: 'lb' });
    assert.equal(scale.status, 200);
    assert.equal(scale.body.connected, true);
    assert.equal(typeof scale.body.weightLb, 'number');
    mark('Simulador de báscula COM entrega peso');

    const intake = await request(app).post('/api/intakes').set('Authorization', admin).send({
      is_maquila: true,
      client_id: client.body.id,
      producer_name: 'Finca QA',
      phone: '55556666',
      ticket_number: 'PESO-QA-001',
      variety_id: createdVariety.body.id,
      process_type_id: process.id,
      stage: 'pergamino',
      roast_mode: 'gramos',
      roast_grams: 200,
      packaging_type_id: packaging.id,
      gross_lb: 150.5,
      tare_lb: 0.5,
      moisture_percent: 11.4,
      scale_source: 'simulator',
      com_port: 'COM3',
    });
    assert.equal(intake.status, 201, intake.body.error);
    assert.equal(intake.body.net_lb, 150);
    assert.equal(intake.body.net_qq, 1.5);
    assert.equal(intake.body.ownership, 'maquila');
    mark('Ingreso de maquila calcula 150 lb = 1.500 qq');

    const own = await request(app).post('/api/intakes').set('Authorization', admin).send({
      is_maquila: false,
      producer_name: 'Café propio QA',
      phone: '55557777',
      variety_id: variety.id,
      process_type_id: process.id,
      stage: 'pergamino',
      roast_mode: 'molienda',
      grind_percent: 65,
      packaging_type_id: packaging.id,
      gross_lb: 100,
      tare_lb: 0,
      moisture_percent: 10.5,
    });
    assert.equal(own.status, 201, own.body.error);
    assert.equal(own.body.ownership, 'propio');
    assert.equal(own.body.net_qq, 1);

    const inventory = await request(app).get('/api/inventory').set('Authorization', admin);
    assert.equal(inventory.status, 200);
    assert.equal(inventory.body.summary.net_qq, 2.5);
    assert.equal(inventory.body.summary.maquila_qq, 1.5);
    assert.equal(inventory.body.summary.propio_qq, 1);
    mark('Inventario acumula el neto y separa maquila de café propio');

    const formula = await request(app).post('/api/formulas').set('Authorization', admin).send({
      name: 'Fórmula QA 48 horas',
      intake_id: intake.body.id,
      client_id: client.body.id,
      description: 'Entrega de tueste para el cliente de prueba.',
    });
    assert.equal(formula.status, 201, formula.body.error);
    const remaining = (new Date(formula.body.deadline_at).getTime() - Date.now()) / 3600000;
    assert.ok(remaining > 47.9 && remaining < 48.05, `plazo ${remaining}`);
    mark('La fórmula fija el límite de entrega a 48 horas');

    const trill = await request(app).post(`/api/inventory/${own.body.lot_id}/transform`).set('Authorization', admin).send({
      stage: 'trilla', weight_lb: 40,
    });
    assert.equal(trill.status, 201, trill.body.error);
    assert.equal(trill.body.stage, 'trilla');
    assert.equal(trill.body.net_lb, 40);

    const roast = await request(app).post('/api/roasts').set('Authorization', admin).send({
      shipment_number: 'ENV-QA-77',
      lot_id: trill.body.id,
      formula_id: formula.body.id,
      weight_in_lb: 20,
      weight_out_lb: 16.8,
      moisture_percent: 3.2,
    });
    assert.equal(roast.status, 201, roast.body.error);
    assert.equal(roast.body.shipment_number, 'ENV-QA-77');
    assert.equal(roast.body.weight_out_qq, 0.168);
    assert.equal(roast.body.yield_percent, 84);
    mark('Tostado registra el proceso de envío y el peso obtenido');

    const priced = await request(app).patch(`/api/inventory/${intake.body.lot_id}/prices`).set('Authorization', admin).send({ price_per_qq: 2000 });
    assert.equal(priced.status, 200, priced.body.error);
    assert.equal(priced.body.price_per_qq, 2000);
    assert.equal(priced.body.price_per_lb, 20);
    mark('Maquila asigna precio por quintal y deriva el precio por libra');

    const quality = await request(app).post('/api/quality').set('Authorization', admin).send({
      lot_id: intake.body.lot_id,
      quality_percent: 86.25,
      cupping_score: 87.5,
      cupping_notes: 'Cacao, flor de naranjo y miel.',
      notes: 'Lote estable para espresso.',
      moisture_percent: 11.2,
    });
    assert.equal(quality.status, 201, quality.body.error);
    assert.ok(quality.body.reference.trilla.available_qq > 0);
    assert.ok(quality.body.reference.tostado.available_qq > 0);
    mark('Calidad queda ligada al lote y muestra trilla, tostado y almacenamiento');

    const sale = await request(app).post('/api/sales').set('Authorization', admin).send({
      client_id: client.body.id,
      packaging_notes: '10 bolsas de 1 lb.',
      items: [{ lot_id: intake.body.lot_id, packaging_type_id: packaging.id, packages: 10, weight_lb: 10 }],
    });
    assert.equal(sale.status, 201, sale.body.error);
    assert.equal(sale.body.subtotal, 200);
    assert.equal(sale.body.items.length, 1);
    const afterSale = await request(app).get('/api/inventory?available=1').set('Authorization', admin);
    const lot = afterSale.body.lots.find((item) => item.id === intake.body.lot_id);
    assert.equal(lot.available_lb, 140);
    mark('La orden de venta descuenta el inventario y calcula el total');

    const cancelled = await request(app).patch(`/api/sales/${sale.body.id}`).set('Authorization', admin).send({ status: 'anulada' });
    assert.equal(cancelled.status, 200, cancelled.body.error);
    const restored = await request(app).get('/api/inventory?available=1').set('Authorization', admin);
    assert.equal(restored.body.lots.find((item) => item.id === intake.body.lot_id).available_lb, 150);
    mark('Anular la orden devuelve la existencia');

    const employee = await request(app).post('/api/employees').set('Authorization', admin).send({
      first_name: 'Ana', last_name: 'Ramírez', dpi: '3012456780101', phone: '55558888', base_salary: 4000,
    });
    assert.equal(employee.status, 201, employee.body.error);
    const payroll = await request(app).post('/api/payroll').set('Authorization', admin).send({
      employee_id: employee.body.id, period_month: '2026-12', overtime_hours: 10,
    });
    assert.equal(payroll.status, 201, payroll.body.error);
    assert.equal(Number(payroll.body.gross_amount), 4250);
    assert.equal(Number(payroll.body.igss_laboral), 205.28);
    assert.equal(Number(payroll.body.igss_patronal), 538.48);
    assert.equal(Number(payroll.body.net_amount), 4044.72);
    mark('Planilla suma sueldo fijo, hora extra a 1.5 e IGSS laboral');

    const cost = await request(app).post('/api/costs').set('Authorization', admin).send({
      category: 'Gas', description: 'Gas de prueba', amount: 150.25, period_month: '2026-12',
    });
    assert.equal(cost.status, 201, cost.body.error);
    mark('Costo fijo mensual registrado');

    const files = [
      [`/api/exports/intakes/${intake.body.id}?format=pdf`, '%PDF', 'formulario-ingreso.pdf'],
      [`/api/exports/intakes/${intake.body.id}?format=xlsx`, 'PK', 'formulario-ingreso.xlsx'],
      ['/api/exports/intakes?format=pdf', '%PDF', 'ingresos.pdf'],
      ['/api/exports/inventory?format=xlsx', 'PK', 'inventario.xlsx'],
      [`/api/exports/sales/${sale.body.id}?format=pdf`, '%PDF', 'orden.pdf'],
      ['/api/exports/reports/pergamino?format=pdf', '%PDF', 'pergamino.pdf'],
      ['/api/exports/reports/tostado?format=xlsx', 'PK', 'tostado.xlsx'],
      ['/api/exports/reports/humedad?format=pdf', '%PDF', 'humedad.pdf'],
      ['/api/exports/formulas?format=pdf', '%PDF', 'formulas.pdf'],
      ['/api/exports/costs?format=xlsx', 'PK', 'costos.xlsx'],
      ['/api/exports/payroll?format=pdf', '%PDF', 'planilla.pdf'],
      ['/api/exports/quality?format=xlsx', 'PK', 'calidad.xlsx'],
    ];
    const outDir = path.join(root, 'qa/descargas');
    mkdirSync(outDir, { recursive: true });
    for (const [url, signature, filename] of files) {
      const buffer = await download(url, admin);
      assert.equal(buffer.subarray(0, signature.length).toString(), signature, filename);
      writeFileSync(path.join(outDir, filename), buffer);
    }
    mark('Formularios y reportes descargan PDF y Excel válidos');

    const badRoast = await request(app).post('/api/roasts').set('Authorization', admin).send({
      shipment_number: '', lot_id: trill.body.id, weight_in_lb: 1, weight_out_lb: 1,
    });
    assert.equal(badRoast.status, 400);
    const tooHeavy = await request(app).post('/api/roasts').set('Authorization', admin).send({
      shipment_number: 'ENV-MALO', lot_id: trill.body.id, weight_in_lb: 5, weight_out_lb: 9,
    });
    assert.equal(tooHeavy.status, 400);
    mark('Validaciones de envío y merma de tueste activas');

    const report = [
      '# Informe QA — Creativa Beneficio',
      '',
      `Fecha: ${new Date().toISOString()}`,
      '',
      'Resultado: aprobado',
      '',
      ...checks.map((item) => `- [x] ${item}`),
      '',
    ].join('\n');
    writeFileSync(path.join(root, 'qa/informe.md'), report);
  } finally {
    await closePool();
  }
});
