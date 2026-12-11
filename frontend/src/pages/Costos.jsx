import { useState } from 'react';
import { DownloadButtons, ErrorText, Field, Page, Section, Table } from '../components/ui';
import { api, downloadFile } from '../lib/api';
import { money, monthLabel, requiredNumber } from '../lib/format';
import { useFetch } from '../lib/useFetch';

const categories = ['Gas', 'Energía eléctrica', 'Agua', 'Alquiler', 'Internet', 'Mantenimiento', 'Otro'];

export function Costos({ notify }) {
  const data = useFetch('/api/costs');
  const [form, setForm] = useState({ category: 'Gas', description: '', amount: '', period_month: new Date().toISOString().slice(0, 7), notes: '' });
  const [error, setError] = useState('');
  const totals = (data.data?.totals || []).slice(0, 3);
  const lead = totals[0];
  const earlier = totals.slice(1);

  async function save(event) {
    event.preventDefault();
    setError('');
    try {
      await api.post('/api/costs', { ...form, amount: requiredNumber(form.amount, 'El monto') });
      setForm({ ...form, description: '', amount: '', notes: '' });
      data.reload();
      notify('Costo fijo registrado.');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Page
      eyebrow="Administración"
      title="Costos fijos"
      description="Gas, energía, agua, alquiler y el resto de gastos mensuales de la tostaduría."
      actions={<DownloadButtons onPdf={() => downloadFile('/api/exports/costs?format=pdf', 'costos.pdf')} onExcel={() => downloadFile('/api/exports/costs?format=xlsx', 'costos.xlsx')} />}
    >
      <ErrorText>{data.error}</ErrorText>
      {lead ? (
        <article className="overflow-hidden rounded-2xl border border-pine bg-pine shadow-card">
          <div className="h-0.5 bg-gold" aria-hidden="true" />
          <div className={`grid gap-6 p-6 md:p-8 ${earlier.length ? 'md:grid-cols-[minmax(0,1.4fr)_minmax(16rem,0.7fr)] md:items-end' : ''}`}>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">Total del mes</p>
              <p className="mt-3 text-5xl font-semibold tracking-tight text-canvas tabular-nums md:text-6xl">{money(lead.total)}</p>
              <p className="mt-3 text-sm text-canvas">{lead.month}</p>
            </div>
            {earlier.length > 0 && (
              <div className="rounded-xl bg-canvas p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Otros meses</p>
                <div className="mt-3 divide-y divide-edge">
                  {earlier.map((total) => (
                    <div key={total.month} className="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
                      <span className="text-sm text-muted">{total.month}</span>
                      <span className="text-sm font-semibold tabular-nums text-ink">{money(total.total)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </article>
      ) : !data.loading && !data.error && (
        <article className="card relative overflow-hidden">
          <span className="absolute inset-y-0 left-0 w-0.5 bg-gold" aria-hidden="true" />
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">Total del mes</p>
          <p className="mt-3 text-4xl font-semibold tracking-tight text-ink">—</p>
          <p className="mt-2 text-sm text-muted">Todavía no hay costos registrados.</p>
        </article>
      )}
      <Section title="Registrar gasto">
        <form className="grid gap-4 md:grid-cols-2" onSubmit={save}>
          <Field label="Categoría">
            <select className="field" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>
              {categories.map((item) => <option key={item}>{item}</option>)}
            </select>
          </Field>
          <Field label="Mes"><input className="field" type="month" value={form.period_month} onChange={(event) => setForm({ ...form, period_month: event.target.value })} required /></Field>
          <Field label="Descripción"><input className="field" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} required /></Field>
          <Field label="Monto (Q)"><input className="field tabular-nums" inputMode="decimal" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} required /></Field>
          <Field label="Notas" className="md:col-span-2"><input className="field" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></Field>
          <div className="space-y-3 md:col-span-2">
            <ErrorText>{error}</ErrorText>
            <button className="btn-primary" type="submit">Registrar gasto</button>
          </div>
        </form>
      </Section>
      <Table
        columns={[
          { key: 'month', header: 'Mes', render: (row) => monthLabel(row.period_month) },
          { key: 'cat', header: 'Categoría', render: (row) => row.category },
          { key: 'desc', header: 'Descripción', render: (row) => row.description },
          { key: 'amount', header: 'Monto', render: (row) => <span className="font-semibold tabular-nums text-ink">{money(row.amount)}</span> },
          { key: 'del', header: '', render: (row) => <button type="button" className="btn-danger" onClick={async () => { await api.del(`/api/costs/${row.id}`); data.reload(); }}>Quitar</button> },
        ]}
        rows={data.data?.costs || []}
      />
    </Page>
  );
}
