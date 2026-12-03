# Creativa · Beneficio de café

Sistema operativo del beneficio de Creativa Coffee Roasters: ingreso con báscula, fórmulas, tueste, inventario, maquila, calidad, ventas, reportes, costos fijos y planillas.

## Estructura

```text
backend/                 API Node.js y PostgreSQL
  src/schema.sql         Tablas y relaciones
  src/domain.js          Reglas de negocio
  src/calc.js            Quintales, IGSS y plazo de 48 horas
  src/scale/             Agente aislado del puerto COM
  src/services/          PDF y Excel
frontend/                React + Vite + Tailwind
  src/scale/             Web Serial, aislado del formulario
  public/brand/          Logo de Creativa
  public/fonts/          Stropica y Nanum Gothic
docker-compose.yml       PostgreSQL 16
```

## Cómo ejecutarlo

```bash
docker compose up -d
npm run install:all
npm run dev
```

- Aplicación: http://localhost:5173
- API: http://localhost:4000

Administrador de demostración: `admin` / `Creativa2026!`

Las demás cuentas están en la pantalla de acceso. El administrador entra a todos los módulos. Operación, calidad, ventas y contabilidad ven solo su área.

## Reglas de cálculo

- **Quintal:** 1 qq = 100 lb. `qq = libras / 100`. Se puede cambiar en Ajustes.
- **Precio:** precio por libra = precio por quintal / 100, y al revés.
- **Entrega:** cada fórmula vence a las 48 horas de crearse. Menos de 6 horas se marca por vencer.
- **Hora extra:** `(sueldo fijo / 240) × 1.5 × horas`.
- **IGSS laboral:** 4.83% del total devengado (sueldo fijo + horas extras). Es el descuento del trabajador.
- **IGSS patronal:** 12.67% del mismo total. Es referencia de costo del beneficio y no se resta del líquido.
- El techo salarial del IGSS queda vacío a propósito. Si se llena en Ajustes, la tasa se calcula solo hasta ese monto.

## Báscula

Hay tres caminos y ninguno está mezclado con el formulario:

1. **Simulador**, para operar y probar sin pesa.
2. **Web Serial**, en Chrome o Edge. El navegador pide el puerto y lee la trama en `frontend/src/scale`.
3. **Agente local**, en `backend/src/scale`. En la computadora de la báscula: `npm install serialport --prefix backend` y luego conectar desde Ingreso, o ejecutar `node backend/src/scale/standalone.js COM3 9600 lb`.

## Pruebas

```bash
npm test --prefix backend
npm run build --prefix frontend
```

El informe queda en `qa/informe.md` cuando el flujo completo pasa.
