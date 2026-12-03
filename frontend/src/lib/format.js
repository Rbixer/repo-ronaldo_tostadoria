export function toNumber(value) {
  if (typeof value === 'number') return value;
  return Number(String(value ?? '').trim().replace(/\s/g, '').replace(',', '.'));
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
