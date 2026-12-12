-- Creativa Coffee Roasters · esquema operativo del beneficio

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  full_name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  email TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('administrador', 'operador', 'calidad', 'ventas', 'contabilidad')),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  igss_laboral_rate NUMERIC(8,5) NOT NULL DEFAULT 0.04830,
  igss_patronal_rate NUMERIC(8,5) NOT NULL DEFAULT 0.12670,
  igss_salary_cap NUMERIC(14,2),
  overtime_multiplier NUMERIC(6,3) NOT NULL DEFAULT 1.500,
  hours_per_month NUMERIC(8,2) NOT NULL DEFAULT 240,
  qq_to_lb NUMERIC(8,2) NOT NULL DEFAULT 100,
  delivery_hours INT NOT NULL DEFAULT 48,
  scale_unit TEXT NOT NULL DEFAULT 'lb' CHECK (scale_unit IN ('lb', 'kg')),
  scale_mode TEXT NOT NULL DEFAULT 'simulator' CHECK (scale_mode IN ('simulator', 'agent', 'webserial')),
  scale_port TEXT,
  scale_baud INTEGER NOT NULL DEFAULT 9600,
  company_name TEXT NOT NULL DEFAULT 'Creativa Coffee Roasters'
);

INSERT INTO app_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS varieties (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS process_types (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS packaging_types (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  capacity_lb NUMERIC(12,3),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS clients (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  nit TEXT,
  address TEXT,
  notes TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS intakes (
  id SERIAL PRIMARY KEY,
  ticket_number TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'activo' CHECK (status IN ('activo', 'anulado')),
  is_maquila BOOLEAN NOT NULL DEFAULT FALSE,
  ownership TEXT NOT NULL CHECK (ownership IN ('maquila', 'propio')),
  client_id INT REFERENCES clients (id),
  producer_name TEXT,
  phone TEXT NOT NULL,
  variety_id INT NOT NULL REFERENCES varieties (id),
  process_type_id INT NOT NULL REFERENCES process_types (id),
  stage TEXT NOT NULL CHECK (stage IN ('pergamino', 'trilla', 'tostado', 'almacenamiento')),
  roast_mode TEXT NOT NULL CHECK (roast_mode IN ('gramos', 'molienda')),
  roast_grams NUMERIC(12,3),
  grind_percent NUMERIC(6,2),
  packaging_type_id INT REFERENCES packaging_types (id),
  gross_lb NUMERIC(14,3) NOT NULL CHECK (gross_lb > 0),
  tare_lb NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (tare_lb >= 0),
  net_lb NUMERIC(14,3) NOT NULL CHECK (net_lb > 0),
  net_qq NUMERIC(14,4) NOT NULL CHECK (net_qq > 0),
  moisture_percent NUMERIC(6,2),
  scale_source TEXT NOT NULL DEFAULT 'manual',
  com_port TEXT,
  notes TEXT,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by INT REFERENCES users (id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inventory_lots (
  id SERIAL PRIMARY KEY,
  lot_code TEXT NOT NULL UNIQUE,
  intake_id INT REFERENCES intakes (id) ON DELETE CASCADE,
  parent_lot_id INT REFERENCES inventory_lots (id),
  ownership TEXT NOT NULL CHECK (ownership IN ('maquila', 'propio')),
  variety_id INT REFERENCES varieties (id),
  process_type_id INT REFERENCES process_types (id),
  stage TEXT NOT NULL CHECK (stage IN ('pergamino', 'trilla', 'tostado', 'almacenamiento')),
  net_lb NUMERIC(14,3) NOT NULL CHECK (net_lb >= 0),
  net_qq NUMERIC(14,4) NOT NULL CHECK (net_qq >= 0),
  available_lb NUMERIC(14,3) NOT NULL CHECK (available_lb >= 0),
  available_qq NUMERIC(14,4) NOT NULL CHECK (available_qq >= 0),
  moisture_percent NUMERIC(6,2),
  price_per_qq NUMERIC(14,2),
  price_per_lb NUMERIC(14,4),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS formulas (
  id SERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  intake_id INT REFERENCES intakes (id),
  client_id INT REFERENCES clients (id),
  description TEXT,
  instructions TEXT,
  status TEXT NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'en_proceso', 'listo', 'entregado')),
  deadline_at TIMESTAMPTZ NOT NULL,
  created_by INT REFERENCES users (id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS transformations (
  id SERIAL PRIMARY KEY,
  source_lot_id INT NOT NULL REFERENCES inventory_lots (id),
  target_lot_id INT NOT NULL REFERENCES inventory_lots (id),
  stage TEXT NOT NULL,
  weight_in_lb NUMERIC(14,3) NOT NULL,
  weight_out_lb NUMERIC(14,3) NOT NULL,
  weight_out_qq NUMERIC(14,4) NOT NULL,
  notes TEXT,
  created_by INT REFERENCES users (id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS roasts (
  id SERIAL PRIMARY KEY,
  shipment_number TEXT NOT NULL,
  intake_id INT REFERENCES intakes (id),
  source_lot_id INT NOT NULL REFERENCES inventory_lots (id),
  formula_id INT REFERENCES formulas (id),
  weight_in_lb NUMERIC(14,3) NOT NULL CHECK (weight_in_lb > 0),
  weight_out_lb NUMERIC(14,3) NOT NULL CHECK (weight_out_lb > 0),
  weight_out_qq NUMERIC(14,4) NOT NULL,
  yield_percent NUMERIC(6,2) NOT NULL,
  moisture_percent NUMERIC(6,2),
  output_lot_id INT REFERENCES inventory_lots (id),
  notes TEXT,
  roasted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by INT REFERENCES users (id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS quality_analyses (
  id SERIAL PRIMARY KEY,
  lot_id INT NOT NULL REFERENCES inventory_lots (id),
  quality_percent NUMERIC(6,2) NOT NULL CHECK (quality_percent >= 0 AND quality_percent <= 100),
  notes TEXT,
  cupping_score NUMERIC(5,2) CHECK (cupping_score IS NULL OR (cupping_score >= 0 AND cupping_score <= 100)),
  cupping_notes TEXT,
  moisture_percent NUMERIC(6,2),
  created_by INT REFERENCES users (id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sales_orders (
  id SERIAL PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  client_id INT NOT NULL REFERENCES clients (id),
  status TEXT NOT NULL DEFAULT 'confirmada' CHECK (status IN ('confirmada', 'entregada', 'anulada')),
  notes TEXT,
  packaging_notes TEXT,
  subtotal NUMERIC(14,2) NOT NULL DEFAULT 0,
  created_by INT REFERENCES users (id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sales_order_items (
  id SERIAL PRIMARY KEY,
  order_id INT NOT NULL REFERENCES sales_orders (id) ON DELETE CASCADE,
  lot_id INT NOT NULL REFERENCES inventory_lots (id),
  packaging_type_id INT REFERENCES packaging_types (id),
  packages INT NOT NULL DEFAULT 1 CHECK (packages > 0),
  weight_lb NUMERIC(14,3) NOT NULL CHECK (weight_lb > 0),
  weight_qq NUMERIC(14,4) NOT NULL,
  unit_price_lb NUMERIC(14,4) NOT NULL,
  unit_price_qq NUMERIC(14,2),
  line_total NUMERIC(14,2) NOT NULL
);

CREATE TABLE IF NOT EXISTS fixed_costs (
  id SERIAL PRIMARY KEY,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  amount NUMERIC(14,2) NOT NULL CHECK (amount >= 0),
  period_month DATE NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS employees (
  id SERIAL PRIMARY KEY,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  dpi TEXT NOT NULL UNIQUE,
  phone TEXT,
  base_salary NUMERIC(14,2) NOT NULL CHECK (base_salary >= 0),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS payroll_entries (
  id SERIAL PRIMARY KEY,
  employee_id INT NOT NULL REFERENCES employees (id),
  period_month DATE NOT NULL,
  overtime_hours NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (overtime_hours >= 0),
  hourly_rate NUMERIC(14,4) NOT NULL,
  overtime_amount NUMERIC(14,2) NOT NULL,
  gross_amount NUMERIC(14,2) NOT NULL,
  igss_laboral NUMERIC(14,2) NOT NULL,
  igss_patronal NUMERIC(14,2) NOT NULL,
  net_amount NUMERIC(14,2) NOT NULL,
  igss_laboral_rate NUMERIC(8,5) NOT NULL,
  igss_patronal_rate NUMERIC(8,5) NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (employee_id, period_month)
);

CREATE INDEX IF NOT EXISTS idx_intakes_received ON intakes (received_at DESC);
CREATE INDEX IF NOT EXISTS idx_lots_stage ON inventory_lots (stage) WHERE active;
CREATE INDEX IF NOT EXISTS idx_lots_ownership ON inventory_lots (ownership) WHERE active;
CREATE INDEX IF NOT EXISTS idx_formulas_deadline ON formulas (deadline_at);
CREATE INDEX IF NOT EXISTS idx_clients_name ON clients (name);
CREATE INDEX IF NOT EXISTS idx_costs_month ON fixed_costs (period_month);
CREATE INDEX IF NOT EXISTS idx_payroll_month ON payroll_entries (period_month);
