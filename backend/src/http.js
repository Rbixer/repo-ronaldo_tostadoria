export function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  error.expose = true;
  return error;
}

export function asyncRoute(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch((error) => {
      if (error.code === '23505') {
        next(httpError(409, 'Ya existe un registro con esos datos únicos.'));
        return;
      }
      if (error.code === '23503') {
        next(httpError(400, 'El registro está vinculado a otra información del beneficio.'));
        return;
      }
      next(error);
    });
  };
}

export function required(value, label) {
  if (value == null || String(value).trim() === '') {
    throw httpError(400, `${label} es obligatorio.`);
  }
  return String(value).trim();
}

export function parseNumber(value) {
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

export function asNumber(value, label) {
  const number = parseNumber(value);
  if (!Number.isFinite(number)) throw httpError(400, `${label} debe ser numérico.`);
  return number;
}

export function asId(value, label) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw httpError(400, `${label} no es válido.`);
  return id;
}
