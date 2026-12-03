import { Link } from 'react-router-dom';
import { useFetch } from '../lib/useFetch';
import { money, qty, when } from '../lib/format';
import { Badge, Page, Stat, timeTone } from '../components/ui';

export function Dashboard() {
  const { data, error, loading } = useFetch('/api/dashboard');
  if (loading) return <p className="text-muted">Cargando la tostaduría…</p>;
  if (error) return <p className="text-red-800">{error}</p>;
  const stock = data.stock;
  return (
    <Page eyebrow="Hoy en piso" title="Tablero" description="Verde, tueste y plazos de entrega. El disponible ya descuenta lo que salió en órdenes.">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Stat label="Neto ingresado" value={`${qty(stock.net_qq, 3)} qq`} detail={`${qty(stock.net_lb, 2)} lb acumuladas`} />
        <Stat label="Maquila" value={`${qty(stock.maquila_qq, 3)} qq`} detail="Peso neto de ingresos de servicio" />
        <Stat label="Café propio" value={`${qty(stock.propio_qq, 3)} qq`} detail="Peso neto de café de la casa" />
        <Stat label="Disponible" value={`${qty(stock.available_qq, 3)} qq`} detail={`Ventas del mes ${money(data.month_sales)} · Costos ${money(data.month_costs)}`} />
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <article className="card">
          <h2 className="text-sm font-semibold text-ink">Plazos de fórmula</h2>
          <p className="mt-1 text-sm text-muted">{data.formulas.overdue_count} vencidas de {data.formulas.open_count} abiertas. El máximo de entrega es 48 horas.</p>
          <div className="mt-4 space-y-3">
            {data.formula_alerts.map((formula) => (
              <div key={formula.id} className="flex items-center justify-between gap-3 rounded-xl border border-edge px-3 py-3">
                <div>
                  <p className="text-sm text-coffee">{formula.name}</p>
                  <p className="text-xs text-muted">{formula.code} · {when(formula.deadline_at)}</p>
                </div>
                <Badge tone={timeTone(formula.time_status)}>{formula.time_status.replace('_', ' ')}</Badge>
              </div>
            ))}
            {!data.formula_alerts.length && <p className="text-sm text-muted">No hay fórmulas abiertas.</p>}
          </div>
        </article>
        <article className="card">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">Últimos ingresos</h2>
            <Link className="text-sm font-medium text-pine" to="/ingreso">Registrar</Link>
          </div>
          <div className="mt-4 space-y-3">
            {data.recent_intakes.map((intake) => (
              <div key={intake.id} className="flex items-center justify-between gap-3 rounded-xl border border-edge px-3 py-3">
                <div>
                  <p className="text-sm">{intake.ticket_number} · {intake.variety_name}</p>
                  <p className="text-xs text-muted">{intake.ownership} · {when(intake.received_at)}</p>
                </div>
                <p className="text-sm font-medium tabular-nums text-ink">{qty(intake.net_qq, 3)} qq</p>
              </div>
            ))}
          </div>
        </article>
      </div>
    </Page>
  );
}
