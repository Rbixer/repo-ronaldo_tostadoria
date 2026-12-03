import { kgToLb, round } from '../calc.js';

/** Última lectura numérica de una trama típica de báscula serial. */
export function parseScaleChunk(chunk, fallbackUnit = 'lb') {
  const text = String(chunk ?? '').trim();
  if (!text) return null;
  const normalized = text.replace(/,/g, '.');
  const matches = [...normalized.matchAll(/(-?\d+(?:\.\d+)?)(?:\s*(kg|kgs|lb|lbs|g|gr))?(?![a-z])/gi)];
  if (!matches.length) return null;
  const match = matches[matches.length - 1];
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return null;
  const unit = (match[2] || fallbackUnit || 'lb').toLowerCase();
  let weightLb = value;
  if (unit.startsWith('kg')) weightLb = kgToLb(value);
  else if (unit === 'g' || unit === 'gr') weightLb = round(value / 453.59237, 3);
  else weightLb = round(value, 3);
  return { weightLb, raw: text, unit: unit.startsWith('kg') ? 'kg' : unit.startsWith('g') ? 'g' : 'lb' };
}
