import assert from 'node:assert/strict';
import test from 'node:test';
import { calculatePayroll, hoursRemaining, lbToQq, timeStatus } from '../src/calc.js';
import { parseScaleChunk } from '../src/scale/parse.js';

test('quintal guatemalteco: 1 qq = 100 lb', () => {
  assert.equal(lbToQq(100), 1);
  assert.equal(lbToQq(150), 1.5);
  assert.equal(lbToQq(250, 100), 2.5);
});

test('IGSS laboral del 4.83% sobre sueldo fijo más horas extras', () => {
  const result = calculatePayroll({
    baseSalary: 4000,
    overtimeHours: 10,
    settings: {
      hours_per_month: 240,
      overtime_multiplier: 1.5,
      igss_laboral_rate: 0.0483,
      igss_patronal_rate: 0.1267,
      igss_salary_cap: null,
    },
  });
  assert.equal(result.overtimeAmount, 250);
  assert.equal(result.gross, 4250);
  assert.equal(result.igssLaboral, 205.28);
  assert.equal(result.igssPatronal, 538.48);
  assert.equal(result.net, 4044.72);
});

test('el techo salarial del IGSS es opcional', () => {
  const result = calculatePayroll({
    baseSalary: 8000,
    overtimeHours: 0,
    settings: {
      hours_per_month: 240,
      overtime_multiplier: 1.5,
      igss_laboral_rate: 0.0483,
      igss_patronal_rate: 0.1267,
      igss_salary_cap: 5000,
    },
  });
  assert.equal(result.igssBase, 5000);
  assert.equal(result.igssLaboral, 241.5);
});

test('la báscula interpreta libras, kilos y gramos', () => {
  assert.equal(parseScaleChunk('ST,GS,   12.50 lb').weightLb, 12.5);
  assert.equal(parseScaleChunk('  10,5 kg').weightLb, 23.149);
  assert.equal(parseScaleChunk('453.592 g', 'g').weightLb, 1);
  assert.equal(parseScaleChunk('sin peso'), null);
});

test('la alerta de 48 horas distingue vencido y por vencer', () => {
  assert.equal(timeStatus(new Date(Date.now() - 60_000), 'pendiente'), 'vencido');
  assert.equal(timeStatus(new Date(Date.now() + 2 * 3600_000), 'en_proceso'), 'por_vencer');
  assert.equal(timeStatus(new Date(Date.now() + 40 * 3600_000), 'pendiente'), 'a_tiempo');
  assert.equal(timeStatus(new Date(Date.now() - 3600_000), 'entregado'), 'entregado');
  assert.ok(hoursRemaining(new Date(Date.now() + 48 * 3600_000)) > 47);
});
