import { NavLink, useNavigate } from 'react-router-dom';

const NAV = [
  { section: 'Piso', items: [
    { to: '/', label: 'Tablero', end: true, icon: 'home' },
    { to: '/ingreso', label: 'Ingreso', module: 'ingreso', icon: 'in' },
    { to: '/formulas', label: 'Fórmulas', module: 'formulas', icon: 'formula' },
    { to: '/tostado', label: 'Tostado', module: 'tostado', icon: 'roast' },
  ] },
  { section: 'Café', items: [
    { to: '/inventario', label: 'Inventario', module: 'inventario', icon: 'box' },
    { to: '/maquila', label: 'Maquila', module: 'maquila', icon: 'tag' },
    { to: '/calidad', label: 'Calidad', module: 'calidad', icon: 'cup' },
  ] },
  { section: 'Despacho', items: [
    { to: '/clientes', label: 'Clientes', module: 'clientes', icon: 'people' },
    { to: '/empaque', label: 'Empaque', module: 'empaque', icon: 'bag' },
    { to: '/ventas', label: 'Órdenes', module: 'ventas', icon: 'order' },
  ] },
  { section: 'Casa', items: [
    { to: '/reportes', label: 'Reportes', module: 'reportes', icon: 'chart' },
    { to: '/analisis', label: 'Análisis', module: 'analisis', icon: 'chart' },
    { to: '/costos', label: 'Costos', module: 'costos', icon: 'cost' },
    { to: '/planillas', label: 'Planillas', module: 'planillas', icon: 'pay' },
    { to: '/usuarios', label: 'Usuarios', module: 'usuarios', icon: 'people' },
    { to: '/ajustes', label: 'Ajustes', module: 'ajustes', icon: 'gear' },
  ] },
];

function Icon({ name }) {
  const paths = {
    home: 'M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z',
    in: 'M12 4v10m0 0 3.5-3.5M12 14 8.5 10.5M5 18h14',
    formula: 'M7 7h10M7 12h10M7 17h6',
    roast: 'M8 18a4 4 0 0 1 8 0M9 10c.4-2 1.6-3 3-3s2.6 1 3 3M12 4v1',
    box: 'M4 8l8-4 8 4-8 4-8-4Zm0 0v8l8 4 8-4V8',
    tag: 'M4 12V5h7l8 8-7 7-8-8Z',
    cup: 'M7 8h8v5a4 4 0 0 1-8 0V8Zm8 1h2a2 2 0 0 1 0 4h-2M8 19h8',
    people: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm6 0a2.5 2.5 0 1 0 0-5M4 19a5 5 0 0 1 10 0M15 19a4 4 0 0 1 5-3.8',
    bag: 'M7 8V7a5 5 0 0 1 10 0v1M6 8h12l-1 12H7L6 8Z',
    order: 'M7 4h7l4 4v12H7V4Zm7 0v4h4M9 13h6M9 16h4',
    chart: 'M5 19V10M10 19V5M15 19v-7M20 19V8',
    cost: 'M12 4v16M16 7.5c0-1.4-1.8-2.5-4-2.5S8 6.1 8 7.5 9.8 10 12 10s4 1.1 4 2.5-1.8 2.5-4 2.5-4-1.1-4-2.5',
    pay: 'M5 8h14v10H5V8Zm0 3h14M8 6V5m8 1V5',
    gear: 'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM12 4v2M12 18v2M4 12H2M22 12h-2M6.2 6.2 4.8 4.8M19.2 19.2l-1.4-1.4M17.8 6.2l1.4-1.4M4.8 19.2l1.4-1.4',
  };
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}

export function Layout({ user, onLogout, children }) {
  const navigate = useNavigate();
  const allowed = (item) => !item.module || user.modules?.includes(item.module);

  return (
    <div className="min-h-screen bg-gray-100 lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="flex flex-col bg-white shadow-lg lg:sticky lg:top-0 lg:h-screen">
        <div className="border-b border-gray-200 px-6 py-5">
          <img src="/brand/logo-green.png" alt="Creativa Coffee Roasters" className="mx-auto h-20 w-auto object-contain" />
          <p className="mt-2 text-center text-xs text-gray-600">Sistema de la tostaduría</p>
        </div>
        <div className="border-b border-gray-200 bg-gray-50 px-4 py-3">
          <p className="truncate text-sm font-medium text-gray-900">{user.full_name}</p>
          <p className="text-xs capitalize text-gray-600">{user.role}</p>
        </div>
        <nav className="flex-1 space-y-4 overflow-y-auto p-4">
          {NAV.map((group) => {
            const items = group.items.filter(allowed);
            if (!items.length) return null;
            return (
              <div key={group.section} className="space-y-1">
                {items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) => `flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-colors ${isActive ? 'bg-pine text-white shadow-md' : 'text-gray-700 hover:bg-[#eef4ef] hover:text-pine'}`}
                  >
                    <Icon name={item.icon} />
                    {item.label}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>
        <div className="border-t border-gray-200 p-4">
          <button type="button" className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-red-600 hover:bg-red-50" onClick={() => { onLogout(); navigate('/login'); }}>
            Cerrar sesión
          </button>
        </div>
      </aside>
      <main className="min-w-0 p-6">{children}</main>
    </div>
  );
}
