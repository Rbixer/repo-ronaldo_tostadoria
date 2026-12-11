import { Link } from 'react-router-dom';
import { useFetch } from '../lib/useFetch';
import { money, qty, when } from '../lib/format';
import { Badge, ownershipTone, timeTone } from '../components/ui';

const STAGES = [
  ['pergamino', 'Pergamino'],
  ['trilla', 'Trilla'],
  ['tostado', 'Tostado'],
  ['almacenamiento', 'Almacenamiento'],
];

const PLAZOS = {
  vencido: 'Vencido',
  por_vencer: 'Por vencer',
  a_tiempo: 'A tiempo',
  entregado: 'Entregado',
  listo: 'Listo',
};

function plazoHoras(hours) {
  const amount = qty(Math.abs(Number(hours) || 0), 1);
  return Number(hours) < 0 ? `${amount} h de retraso` : `${amount} h`;
}

function todayLabel() {
  return new Intl.DateTimeFormat('es-GT', {
    timeZone: 'America/Guatemala',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());
}

function Metric({ label, value, detail, alert = false }) {
  return (
    <article className={`rounded-lg bg-white p-5 shadow-md ${alert ? 'border-t-4 border-red-600' : 'border-t-4 border-pine'}`}>
      <p className="text-sm font-medium text-gray-500">{label}</p>
      <p className="mt-2 text-3xl font-extrabold tracking-tight text-gray-900 tabular-nums">{value}</p>
      <p className="mt-2 text-sm text-gray-500">{detail}</p>
    </article>
  );
}

function IntakeChart({ points }) {
  const max = Math.max(...points.map((point) => Number(point.net_qq) || 0), 0.001);
  const width = 640;
  const height = 180;
  const gap = 8;
  const barWidth = (width - gap * (points.length + 1)) / points.length;
  return (
    <svg viewBox={`0 0 ${width} ${height + 28}`} className="h-56 w-full" role="img" aria-label="Quintales ingresados por día">
      {points.map((point, index) => {
        const value = Number(point.net_qq) || 0;
        const barHeight = (value / max) * height;
        const x = gap + index * (barWidth + gap);
        const y = height - barHeight;
        return (
          <g key={point.label}>
            <rect x={x} y={y} width={barWidth} height={Math.max(barHeight, value > 0 ? 4 : 0)} rx="4" className="fill-pine" />
            <text x={x + barWidth / 2} y={height + 18} textAnchor="middle" className="fill-gray-500 text-[11px]">{point.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

function StageBars({ stages }) {
  const rows = STAGES.map(([key, label]) => ({
    label,
    qq: Number(stages?.[key]?.available_qq) || 0,
  }));
  const max = Math.max(...rows.map((row) => row.qq), 0.001);
  return (
    <div className="space-y-4">
      {rows.map((row) => (
        <div key={row.label}>
          <div className="mb-1 flex items-baseline justify-between text-sm">
            <span className="font-medium text-gray-800">{row.label}</span>
            <span className="tabular-nums text-gray-600">{qty(row.qq, 3)} qq</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-gray-100">
            <div className="h-full rounded-full bg-gold" style={{ width: `${(row.qq / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Dashboard() {
  const { data, error, loading, reload } = useFetch('/api/dashboard');
  if (loading) return <p className="text-sm text-gray-500">Cargando el dashboard…</p>;
  if (error) return <p className="text-sm text-red-800">{error}</p>;
  const stock = data.stock;
  const overdue = Number(data.formulas.overdue_count) || 0;
  const result = Number(data.month_sales) - Number(data.month_costs);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight text-gray-900">Dashboard</h1>
          <p className="mt-1 text-lg text-gray-600">{todayLabel()}. Operación de la tostaduría en este momento.</p>
        </div>
        <button type="button" className="btn-ghost" onClick={reload}>Actualizar</button>
      </header>

      {overdue > 0 && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <span>{overdue === 1 ? 'Hay 1 fórmula fuera de las 48 horas.' : `Hay ${overdue} fórmulas fuera de las 48 horas.`}</span>
          <Link className="font-semibold underline" to="/formulas">Abrir fórmulas</Link>
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Disponible ahora" value={`${qty(stock.available_qq, 3)} qq`} detail={`${qty(stock.available_lb, 1)} lb en todas las etapas`} />
        <Metric label="Ventas del mes" value={money(data.month_sales)} detail={Number(data.month_orders) === 1 ? '1 orden confirmada' : `${data.month_orders} órdenes confirmadas`} />
        <Metric label="Costos del mes" value={money(data.month_costs)} detail={result >= 0 ? `Margen ${money(result)}` : `Los costos superan las ventas por ${money(Math.abs(result))}`} />
        <Metric label="Fórmulas vencidas" value={overdue} detail={`${data.formulas.open_count} abiertas de un máximo de 48 h`} alert={overdue > 0} />
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <article className="rounded-lg bg-white p-6 shadow-md lg:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-gray-900">Ingreso de café</h2>
              <p className="text-sm text-gray-500">Quintales netos de los últimos 14 días</p>
            </div>
            <Link className="text-sm font-semibold text-pine" to="/ingreso">Registrar</Link>
          </div>
          <IntakeChart points={data.activity || []} />
        </article>
        <article className="rounded-lg bg-white p-6 shadow-md">
          <h2 className="text-xl font-bold text-gray-900">Existencia por etapa</h2>
          <p className="mb-5 text-sm text-gray-500">Disponible para mover o vender</p>
          <StageBars stages={stock.by_stage} />
          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-gray-100 pt-4 text-sm">
            <div>
              <p className="text-gray-500">Maquila</p>
              <p className="text-lg font-bold tabular-nums text-gray-900">{qty(stock.maquila_qq, 3)} qq</p>
            </div>
            <div>
              <p className="text-gray-500">Café propio</p>
              <p className="text-lg font-bold tabular-nums text-gray-900">{qty(stock.propio_qq, 3)} qq</p>
            </div>
          </div>
        </article>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <article className="rounded-lg bg-white p-6 shadow-md lg:col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xl font-bold text-gray-900">Últimos ingresos</h2>
            <Link className="text-sm font-semibold text-pine" to="/inventario">Ver inventario</Link>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-xs uppercase text-gray-500">
                  <th className="py-3 pr-3 font-semibold">Ticket</th>
                  <th className="py-3 pr-3 font-semibold">Variedad</th>
                  <th className="py-3 pr-3 font-semibold">Tipo</th>
                  <th className="py-3 pr-3 font-semibold">Peso</th>
                  <th className="py-3 font-semibold">Recibido</th>
                </tr>
              </thead>
              <tbody>
                {data.recent_intakes.map((intake) => (
                  <tr key={intake.id} className="border-b border-gray-100">
                    <td className="py-3 pr-3 font-medium text-gray-900">{intake.ticket_number}</td>
                    <td className="py-3 pr-3">{intake.variety_name}</td>
                    <td className="py-3 pr-3"><Badge tone={ownershipTone(intake.ownership)}>{intake.ownership === 'maquila' ? 'Maquila' : 'Propio'}</Badge></td>
                    <td className="py-3 pr-3 tabular-nums">{qty(intake.net_qq, 3)} qq</td>
                    <td className="py-3 text-gray-500">{when(intake.received_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
        <div className="space-y-4">
          <article className="rounded-lg bg-white p-6 shadow-md">
            <h2 className="text-xl font-bold text-gray-900">Este mes</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-gray-500">Tostados</dt><dd className="font-semibold tabular-nums">{data.month_roasts}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-gray-500">Rendimiento medio</dt><dd className="font-semibold tabular-nums">{qty(data.month_yield, 1)} %</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-gray-500">Personal activo</dt><dd className="font-semibold tabular-nums">{data.employees}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-gray-500">Neto acumulado</dt><dd className="font-semibold tabular-nums">{qty(stock.net_qq, 3)} qq</dd></div>
            </dl>
          </article>
          <article className="rounded-lg bg-white p-6 shadow-md">
            <h2 className="text-xl font-bold text-gray-900">Plazos</h2>
            {data.formula_alerts.length ? (
              <ul className="mt-3 divide-y divide-gray-100">
                {data.formula_alerts.map((formula) => (
                  <li key={formula.id} className="py-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-gray-900">{formula.name}</p>
                      <Badge tone={timeTone(formula.time_status)}>{PLAZOS[formula.time_status] || formula.time_status}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-gray-500">{formula.code}{formula.client_name ? ` · ${formula.client_name}` : ''} · {plazoHoras(formula.hours_remaining)}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm text-gray-500">No hay fórmulas abiertas.</p>}
          </article>
        </div>
      </section>
    </div>
  );
}
