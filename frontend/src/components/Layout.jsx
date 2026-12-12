import { useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';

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
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}

export function Layout({ user, onLogout, children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const allowed = (item) => !item.module || user.modules?.includes(item.module);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[17.5rem_1fr]">
      <aside className="flex flex-col bg-[#14110E] text-[#F6F1E7] lg:sticky lg:top-0 lg:h-screen">
        <div className="relative overflow-hidden border-b border-[#C6A15B]/30 px-5 pb-6 pt-8">
          <div className="pointer-events-none absolute left-1/2 top-8 h-36 w-36 -translate-x-1/2 rounded-full bg-[#C6A15B]/30 blur-3xl" aria-hidden="true" />
          <img src="/brand/logo-gold.png" alt="Creativa Coffee Roasters" className="relative mx-auto h-28 w-auto object-contain drop-shadow-[0_0_22px_rgba(198,161,91,0.55)]" />
          <p className="relative mt-4 text-center text-[11px] font-semibold uppercase tracking-[0.28em] text-[#C6A15B]">Beneficio de café</p>
        </div>
        <div className="mx-4 mt-4 rounded-2xl border border-[#C6A15B]/30 bg-[#1E1915] px-4 py-3">
          <p className="truncate text-sm font-semibold text-white">{user.full_name}</p>
          <p className="mt-0.5 text-[11px] uppercase tracking-[0.16em] text-[#C6A15B]">{user.role}</p>
        </div>
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
          {NAV.map((group) => {
            const items = group.items.filter(allowed);
            if (!items.length) return null;
            return (
              <div key={group.section}>
                <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C6A15B]/80">{group.section}</p>
                <div className="space-y-0.5">
                  {items.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${isActive ? 'bg-[#F6F1E7] font-semibold text-[#14110E]' : 'text-[#F6F1E7] hover:bg-white/10 hover:text-white'}`}
                    >
                      <Icon name={item.icon} />
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>
        <div className="border-t border-white/10 p-3">
          <button type="button" className="flex w-full items-center justify-center rounded-xl px-3 py-2.5 text-sm text-[#F6F1E7]/80 transition hover:bg-white/10 hover:text-white" onClick={() => { onLogout(); navigate('/login'); }}>
            Cerrar sesión
          </button>
        </div>
      </aside>
      <main className="min-w-0 px-5 py-7 sm:px-8 lg:px-10">{children}</main>
    </div>
  );
}
