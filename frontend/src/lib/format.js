export function toNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
  const text = String(value ?? '').trim().replace(/\s/g, '');
  if (!text || !/^[+-]?[\d.,]+$/.test(text)) return NaN;
  const sign = text.startsWith('-') ? -1 : 1;
  const unsigned = text.replace(/^[+-]/, '');
  const lastComma = unsigned.lastIndexOf(',');
  const lastDot = unsigned.lastIndexOf('.');
  let normalized = unsigned;
  if (lastComma >= 0 && lastDot >= 0) {
    normalized = lastComma > lastDot
      ? unsigned.replace(/\./g, '').replace(',', '.')
      : unsigned.replace(/,/g, '');
  } else if (lastComma >= 0) {
    const groups = unsigned.split(',');
    const thousands = groups.length > 1 && groups.slice(1).every((part) => /^\d{3}$/.test(part));
    normalized = thousands ? groups.join('') : groups.length === 2 ? `${groups[0]}.${groups[1]}` : unsigned;
  } else if ((unsigned.match(/\./g) || []).length > 1) {
    const groups = unsigned.split('.');
    if (groups.slice(1).every((part) => /^\d{3}$/.test(part))) normalized = groups.join('');
  }
  if (!/^\d+(\.\d+)?$/.test(normalized)) return NaN;
  return sign * Number(normalized);
}

export function requiredNumber(value, label) {
  const number = toNumber(value);
  if (!Number.isFinite(number)) throw new Error(`${label} debe ser numérico.`);
  return number;
}

export function optionalNumber(value, label) {
  if (value == null || String(value).trim() === '') return null;
  return requiredNumber(value, label);
}

export function money(value) {
  return new Intl.NumberFormat('es-GT', { style: 'currency', currency: 'GTQ' }).format(Number(value || 0));
}

export function qty(value, digits = 2) {
  return new Intl.NumberFormat('es-GT', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(Number(value || 0));
}

export function when(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('es-GT', {
    timeZone: 'America/Guatemala',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export function monthLabel(value) {
  if (!value) return '—';
  return String(value).slice(0, 7);
}
