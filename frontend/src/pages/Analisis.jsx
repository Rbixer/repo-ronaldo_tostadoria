import { useState } from 'react';
import { downloadFile } from '../lib/api';
import { money, qty } from '../lib/format';
import { useFetch } from '../lib/useFetch';
import { DownloadButtons, Table } from '../components/ui';

const STAGES = {
  pergamino: 'Pergamino',
  trilla: 'Trilla',
  tostado: 'Tostado',
  almacenamiento: 'Almacenamiento',
};

function guatemalaToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala' }).format(new Date());
}

function Metric({ label, value, detail, alert = false }) {
  return (
    <article className={`card ${alert ? 'ring-1 ring-red-200' : ''}`}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">{label}</p>
      <p className="mt-2 font-display text-3xl font-medium tracking-tight text-ink tabular-nums">{value}</p>
      {detail && <p className="mt-2 text-sm text-muted">{detail}</p>}
    </article>
  );
}

function Bars({ points, label }) {
  const max = Math.max(...points.map((point) => Number(point.net_qq) || 0), 0.001);
  const width = 720;
  const height = 170;
  const gap = points.length > 20 ? 3 : 8;
  const barWidth = Math.max((width - gap * (points.length + 1)) / Math.max(points.length, 1), 2);
  return (
    <svg viewBox={`0 0 ${width} ${height + 28}`} className="h-56 w-full" role="img" aria-label={label}>
      {points.map((point, index) => {
        const value = Number(point.net_qq) || 0;
        const barHeight = (value / max) * height;
        const x = gap + index * (barWidth + gap);
        const y = height - barHeight;
        return (
          <g key={`${point.label}-${index}`}>
            <rect x={x} y={y} width={barWidth} height={Math.max(barHeight, value > 0 ? 3 : 0)} rx="3" className="fill-ink" />
            {points.length <= 16 && (
              <text x={x + barWidth / 2} y={height + 18} textAnchor="middle" className="fill-gray-500 text-[11px]">{point.label}</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function Share({ rows }) {
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  return (
    <div className="space-y-4">
      {rows.map((row) => (
        <div key={row.label}>
          <div className="mb-1 flex items-baseline justify-between text-sm">
            <span className="font-medium text-gray-800">{row.label}</span>
            <span className="tabular-nums text-gray-600">{row.text}</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-gray-100">
            <div className={`h-full rounded-full ${row.className}`} style={{ width: `${total ? (row.value / total) * 100 : 0}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Analisis() {
  const today = guatemalaToday();
  const [draft, setDraft] = useState({ from: `${today.slice(0, 8)}01`, to: today });
  const [range, setRange] = useState(draft);
  const [exportError, setExportError] = useState('');
  const { data, error, loading } = useFetch(`/api/analysis?from=${range.from}&to=${range.to}`);

  async function download(format) {
    setExportError('');
    const stamp = `${range.from}_${range.to}`;
    try {
      await downloadFile(`/api/exports/analysis?format=${format}&from=${range.from}&to=${range.to}`, `analisis-${stamp}.${format === 'xlsx' ? 'xlsx' : 'pdf'}`);
    } catch (err) {
      setExportError(err.message);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">Casa</p>
          <h1 className="mt-1 font-display text-4xl font-medium tracking-tight text-ink">Análisis</h1>
          <p className="mt-2 text-sm text-muted">Café, tueste, ventas, costos y calidad del periodo.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DownloadButtons onPdf={() => download('pdf')} onExcel={() => download('xlsx')} />
        </div>
      </header>

      <form
        className="card flex flex-wrap items-end gap-3 !p-4"
        onSubmit={(event) => {
          event.preventDefault();
          setRange(draft);
        }}
      >
        <label className="text-sm text-gray-600">
          Desde
          <input className="field mt-1" type="date" value={draft.from} max={draft.to} onChange={(event) => setDraft((current) => ({ ...current, from: event.target.value }))} required />
        </label>
        <label className="text-sm text-gray-600">
          Hasta
          <input className="field mt-1" type="date" value={draft.to} min={draft.from} onChange={(event) => setDraft((current) => ({ ...current, to: event.target.value }))} required />
        </label>
        <button type="submit" className="btn-primary">Aplicar periodo</button>
      </form>

      {(error || exportError) && <p className="text-sm text-red-800">{error || exportError}</p>}
      {loading && <p className="text-sm text-gray-500">Calculando el periodo…</p>}

      {data && !loading && <Report data={data} />}
    </div>
  );
}

function Report({ data }) {
  const k = data.kpis;
  const overdue = Number(k.formulas_overdue) || 0;
  return (
    <>
      {overdue > 0 && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {overdue === 1 ? '1 fórmula del periodo sigue fuera de las 48 horas.' : `${overdue} fórmulas del periodo siguen fuera de las 48 horas.`}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Café ingresado" value={`${qty(k.net_qq, 3)} qq`} detail={`${Number(k.intakes) === 1 ? '1 ingreso' : `${k.intakes} ingresos`} · ${qty(k.net_lb, 1)} lb`} />
        <Metric label="Rendimiento de tueste" value={`${qty(k.yield, 2)} %`} detail={`${Number(k.roasts) === 1 ? '1 tueste' : `${k.roasts} tuestes`} · merma ${qty(k.loss_lb, 1)} lb`} />
        <Metric label="Ventas" value={money(k.sales)} detail={Number(k.orders) === 1 ? '1 orden vigente' : `${k.orders} órdenes vigentes`} />
        <Metric label="Ventas frente a costos" value={money(k.margin)} detail={`Costos de los meses del periodo: ${money(k.costs)}`} alert={Number(k.margin) < 0} />
      </section>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(18rem,0.8fr)]">
        <article className="card">
          <h2 className="font-display text-2xl font-medium text-ink">{data.bucket === 'week' ? 'Ingreso por semana' : 'Ingreso por día'}</h2>
          <p className="mt-1 text-sm text-gray-500">Quintales netos con ticket activo.</p>
          <div className="mt-4">
            {data.series.length ? <Bars points={data.series} label="Quintales ingresados en el periodo" /> : <p className="text-sm text-gray-500">Sin ingresos en el periodo.</p>}
          </div>
        </article>
        <article className="card">
          <h2 className="font-display text-2xl font-medium text-ink">Pertenencia</h2>
          <div className="mt-5">
            <Share rows={[
              { label: 'Maquila', value: Number(k.maquila_qq), text: `${qty(k.maquila_qq, 3)} qq`, className: 'bg-gold' },
              { label: 'Propio', value: Number(k.propio_qq), text: `${qty(k.propio_qq, 3)} qq`, className: 'bg-ink' },
            ]} />
          </div>
          <h2 className="mt-8 font-display text-2xl font-medium text-ink">Existencia ahora</h2>
          <p className="mt-1 text-sm text-gray-500">{qty(data.stock.available_qq, 3)} qq disponibles al consultar.</p>
          <div className="mt-4">
            <Share rows={data.stages.map((stage) => ({
              label: STAGES[stage.stage] || stage.stage,
              value: Number(stage.available_qq),
              text: `${qty(stage.available_qq, 3)} qq`,
              className: 'bg-ink',
            }))} />
          </div>
        </article>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div>
          <h2 className="mb-3 font-display text-2xl font-medium text-ink">Variedades</h2>
          <Table
            rowKey="name"
            columns={[
              { key: 'name', header: 'Variedad' },
              { key: 'n', header: 'Ingresos' },
              { key: 'net_qq', header: 'Quintales', render: (row) => qty(row.net_qq, 3) },
            ]}
            rows={data.varieties}
          />
        </div>
        <div>
          <h2 className="mb-3 font-display text-2xl font-medium text-ink">Clientes</h2>
          <Table
            rowKey="name"
            columns={[
              { key: 'name', header: 'Cliente' },
              { key: 'n', header: 'Órdenes' },
              { key: 'total', header: 'Total', render: (row) => money(row.total) },
            ]}
            rows={data.clients}
          />
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Humedad de ingreso" value={k.moisture == null ? '—' : `${qty(k.moisture, 2)} %`} detail="Promedio de los tickets con lectura" />
        <Metric label="Calidad" value={k.quality == null ? '—' : `${qty(k.quality, 2)} %`} detail={k.cupping == null ? `${k.quality_n} análisis` : `Taza ${qty(k.cupping, 2)} · ${k.quality_n} análisis`} />
        <Metric label="Fórmulas" value={String(k.formulas)} detail={`${k.formulas_delivered} entregadas · ${k.formulas_open} abiertas`} alert={overdue > 0} />
        <Metric label="Planilla" value={money(k.payroll_net)} detail={`${Number(k.payroll_people) === 1 ? '1 persona' : `${k.payroll_people} personas`} · IGSS ${money(k.payroll_igss)}`} />
      </section>
    </>
  );
}
