export const ACCESS = {
  ingreso: ['operador'],
  formulas: ['operador'],
  tostado: ['operador'],
  inventario: ['operador', 'calidad', 'ventas', 'contabilidad'],
  maquila: ['operador', 'ventas'],
  maquila_precios: ['ventas'],
  calidad: ['calidad'],
  clientes: ['ventas'],
  empaque: ['operador', 'ventas'],
  ventas: ['ventas'],
  reportes: ['ventas', 'contabilidad'],
  analisis: ['ventas', 'contabilidad'],
  costos: ['contabilidad'],
  planillas: ['contabilidad'],
  usuarios: [],
  ajustes: [],
};

export function modulesFor(role) {
  if (role === 'administrador') return Object.keys(ACCESS);
  return Object.entries(ACCESS)
    .filter(([, roles]) => roles.includes(role))
    .map(([name]) => name);
}

export function roleCan(role, ...modules) {
  if (role === 'administrador') return true;
  return modules.some((moduleName) => (ACCESS[moduleName] || []).includes(role));
}
