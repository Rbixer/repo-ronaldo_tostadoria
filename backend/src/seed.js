import bcrypt from 'bcryptjs';
import {
  createCost,
  createEmployee,
  createFormula,
  createIntake,
  createNamed,
  createQuality,
  createRoast,
  createSale,
  savePayroll,
  setLotPrice,
  transformLot,
  updateFormula,
} from './domain.js';

const USERS = [
  ['Administrador Creativa', 'admin', 'Creativa2026!', 'administrador'],
  ['Operador de beneficio', 'operador', 'Operador2026!', 'operador'],
  ['Analista de calidad', 'calidad', 'Calidad2026!', 'calidad'],
  ['Equipo comercial', 'ventas', 'Ventas2026!', 'ventas'],
  ['Contabilidad', 'contabilidad', 'Conta2026!', 'contabilidad'],
];

export async function seedDatabase(pool, { demo = true } = {}) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existing = await client.query('SELECT COUNT(*)::int AS n FROM users');
    if (existing.rows[0].n > 0) {
      await client.query('COMMIT');
      return false;
    }
    const ids = {};
    for (const [fullName, username, password, role] of USERS) {
      const { rows } = await client.query(
        `INSERT INTO users (full_name, username, password_hash, role) VALUES ($1,$2,$3,$4) RETURNING id, username`,
        [fullName, username, await bcrypt.hash(password, 10), role],
      );
      ids[role] = rows[0].id;
    }
    const variety = await named(client, 'varieties', ['Caturra', 'Bourbon', 'Catuaí', 'Pacamara', 'Geisha']);
    const process = await named(client, 'process_types', ['Lavado', 'Honey', 'Natural', 'Semilavado']);
    const pack = {};
    for (const item of [
      ['Saco de yute 100 lb', 100],
      ['Bolsa 5 lb', 5],
      ['Bolsa 1 lb', 1],
      ['Bolsa 12 oz', 0.75],
      ['Granel', null],
    ]) {
      pack[item[0]] = (await createNamed(client, 'packaging_types', { name: item[0], capacity_lb: item[1] })).id;
    }
    const clients = {};
    for (const clientData of [
      ['Café Barista GT', '55551001', 'compras@cafebarista.gt', '1234567-8'],
      ['Hotel Casa Antigua', '55551002', 'alimentos@casaantigua.gt', '8765432-1'],
      ['Exportadora Los Altos', '55551003', 'ops@losaltos.gt', '1122334-5'],
    ]) {
      const { rows } = await client.query(
        `INSERT INTO clients (name, phone, email, nit, address) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
        [clientData[0], clientData[1], clientData[2], clientData[3], 'Guatemala'],
      );
      clients[clientData[0]] = rows[0].id;
    }
    if (demo) await seedDemo(client, { ids, variety, process, pack, clients });
    await client.query('COMMIT');
    return true;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function named(db, table, names) {
  const map = {};
  for (const name of names) map[name] = (await createNamed(db, table, { name })).id;
  return map;
}

async function seedDemo(db, { ids, variety, process, pack, clients }) {
  const admin = ids.administrador;
  const first = await createIntake(db, {
    is_maquila: true,
    client_id: clients['Café Barista GT'],
    producer_name: 'Finca El Roble',
    phone: '55552001',
    ticket_number: 'PESO-10421',
    variety_id: variety.Caturra,
    process_type_id: process.Lavado,
    stage: 'pergamino',
    roast_mode: 'gramos',
    roast_grams: 250,
    packaging_type_id: pack['Saco de yute 100 lb'],
    gross_lb: 252,
    tare_lb: 2,
    moisture_percent: 11.2,
    scale_source: 'manual',
    notes: 'Ingreso de maquila para tueste medio.',
  }, admin);
  const second = await createIntake(db, {
    is_maquila: false,
    producer_name: 'Beneficio Creativa',
    phone: '55552002',
    variety_id: variety.Bourbon,
    process_type_id: process.Honey,
    stage: 'pergamino',
    roast_mode: 'molienda',
    grind_percent: 70,
    packaging_type_id: pack['Granel'],
    gross_lb: 180,
    tare_lb: 0,
    moisture_percent: 10.8,
    notes: 'Café propio para reserva de casa.',
  }, admin);
  await createIntake(db, {
    is_maquila: true,
    client_id: clients['Exportadora Los Altos'],
    producer_name: 'Productor Pacamara',
    phone: '55552003',
    variety_id: variety.Pacamara,
    process_type_id: process.Natural,
    stage: 'pergamino',
    roast_mode: 'gramos',
    roast_grams: 180,
    packaging_type_id: pack['Bolsa 5 lb'],
    gross_lb: 96.5,
    tare_lb: 0.5,
    moisture_percent: 12,
  }, admin);
  const trill = await transformLot(db, second.lot_id, { stage: 'trilla', weight_lb: 40, notes: 'Trilla de bourbon honey.' }, admin);
  await createRoast(db, {
    shipment_number: 'ENV-1042',
    lot_id: trill.id,
    weight_in_lb: 30,
    weight_out_lb: 25.2,
    moisture_percent: 3.4,
    notes: 'Tueste medio. Merma esperada del perfil de casa.',
  }, admin);
  await setLotPrice(db, first.lot_id, { price_per_qq: 1850 });
  const overdue = await createFormula(db, {
    name: 'Tueste casa Barista',
    intake_id: first.id,
    client_id: clients['Café Barista GT'],
    description: 'Tueste medio para espresso de barra.',
    instructions: 'Carga 30 lb. Desarrollo 18%. Entrega en bolsa 5 lb.',
  }, admin);
  await db.query(`UPDATE formulas SET deadline_at = now() - interval '3 hours' WHERE id = $1`, [overdue.id]);
  await createFormula(db, {
    name: 'Reserva Bourbon',
    intake_id: second.id,
    description: 'Molienda media para método filtrado.',
    instructions: 'Separar 12 lb después de trilla.',
  }, admin);
  await createQuality(db, {
    lot_id: first.lot_id,
    quality_percent: 84.5,
    cupping_score: 86,
    cupping_notes: 'Chocolate, panela y cítrico suave. Acidez media.',
    notes: 'Lote apto para tueste de espresso.',
    moisture_percent: 11.1,
  }, ids.calidad);
  await createSale(db, {
    client_id: clients['Café Barista GT'],
    packaging_notes: '8 bolsas de 5 lb, selladas y etiquetadas con lote.',
    notes: 'Entrega en tienda zona 10.',
    items: [{ lot_id: first.lot_id, packaging_type_id: pack['Bolsa 5 lb'], packages: 8, weight_lb: 40 }],
  }, ids.ventas);
  await createCost(db, { category: 'Gas', description: 'Gas para tostador', amount: 2450, period_month: currentMonth(), notes: 'Cilindros del mes' });
  await createCost(db, { category: 'Energía eléctrica', description: 'Consumo de planta', amount: 3180.5, period_month: currentMonth() });
  await createCost(db, { category: 'Agua', description: 'Servicio de agua', amount: 420, period_month: currentMonth() });
  const employee = await createEmployee(db, {
    first_name: 'Marta',
    last_name: 'López García',
    dpi: '2458123450101',
    phone: '55553001',
    base_salary: 4200,
  });
  await createEmployee(db, {
    first_name: 'Carlos',
    last_name: 'Hernández',
    dpi: '1987234560101',
    phone: '55553002',
    base_salary: 3800,
  });
  await savePayroll(db, { employee_id: employee.id, period_month: currentMonth(), overtime_hours: 8, notes: 'Turno de tueste sábado.' });
}

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export async function markFormulaStatus(db, id, status) {
  return updateFormula(db, id, { status });
}
