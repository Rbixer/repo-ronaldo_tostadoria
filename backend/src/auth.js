import jwt from 'jsonwebtoken';
import { getConfig } from './config.js';
import { roleCan } from './access.js';
import { httpError } from './http.js';

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return next(httpError(401, 'Debe iniciar sesión.'));
  try {
    req.user = jwt.verify(token, getConfig().jwtSecret);
    return next();
  } catch {
    return next(httpError(401, 'La sesión expiró. Inicie sesión de nuevo.'));
  }
}

export function allow(...modules) {
  return (req, res, next) => {
    if (!req.user || !roleCan(req.user.role, ...modules)) {
      return next(httpError(403, 'Su rol no tiene acceso a este módulo.'));
    }
    return next();
  };
}

export function signUser(user) {
  return jwt.sign(
    { id: user.id, role: user.role, full_name: user.full_name, username: user.username },
    getConfig().jwtSecret,
    { expiresIn: '12h' },
  );
}
