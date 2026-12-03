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

export function asNumber(value, label) {
  const number = Number(String(value ?? '').trim().replace(',', '.'));
  if (!Number.isFinite(number)) throw httpError(400, `${label} debe ser numérico.`);
  return number;
}

export function asId(value, label) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw httpError(400, `${label} no es válido.`);
  return id;
}
