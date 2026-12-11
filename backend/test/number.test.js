import assert from 'node:assert/strict';
import test from 'node:test';
import { asNumber, parseNumber } from '../src/http.js';

test('la coma de miles no se lee como decimal', () => {
  assert.equal(parseNumber('1,500'), 1500);
  assert.equal(parseNumber('2,450'), 2450);
  assert.equal(parseNumber('1,500.25'), 1500.25);
  assert.equal(parseNumber('1.500,25'), 1500.25);
  assert.equal(parseNumber('4,000.50'), 4000.5);
});

test('la coma decimal sigue valiendo decimales', () => {
  assert.equal(parseNumber('12,5'), 12.5);
  assert.equal(parseNumber('0,0483'), 0.0483);
  assert.equal(parseNumber('1.5'), 1.5);
});

test('un texto que no es número no se convierte en cero', () => {
  assert.equal(Number.isFinite(parseNumber('')), false);
  assert.equal(Number.isFinite(parseNumber('abc')), false);
  assert.equal(Number.isFinite(parseNumber('12%')), false);
  assert.equal(Number.isFinite(parseNumber('2 kg')), false);
  assert.equal(Number.isFinite(parseNumber('   ')), false);
  assert.throws(() => asNumber('abc', 'El sueldo'), /numérico/);
  assert.throws(() => asNumber(null, 'La tara'), /numérico/);
  assert.equal(asNumber('1,500', 'El peso'), 1500);
  assert.equal(asNumber(0, 'El monto'), 0);
});
