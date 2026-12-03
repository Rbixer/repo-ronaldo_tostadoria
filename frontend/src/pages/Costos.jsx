import { useState } from 'react';
import { DownloadButtons, ErrorText, Field, Page, Table } from '../components/ui';
import { api, downloadFile } from '../lib/api';
import { money, monthLabel } from '../lib/format';
import { useFetch } from '../lib/useFetch';

const categories = ['Gas', 'Energía eléctrica', 'Agua', 'Alquiler', 'Internet', 'Mantenimiento', 'Otro'];

export function Costos({ notify }) {
  const data = useFetch('/api/costs');
  const [form, setForm] = useState({ category: 'Gas', description: '', amount: '', period_month: new Date().toISOString().slice(0, 7), notes: '' });
  const [error, setError] = useState('');

  async function save(event) {
    event.preventDefault();
    setError('');
    try {
      await api.post('/api/costs', form);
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
      <div className="grid gap-3 md:grid-cols-3">
        {(data.data?.totals || []).slice(0, 3).map((total) => (
          <article key={total.month} className="card">
            <p className="text-xs font-medium text-muted">{total.month}</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight text-ink tabular-nums">{money(total.total)}</p>
          </article>
        ))}
      </div>
      <form className="card grid gap-4 md:grid-cols-2" onSubmit={save}>
        <Field label="Categoría">
          <select className="field" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>
            {categories.map((item) => <option key={item}>{item}</option>)}
          </select>
        </Field>
        <Field label="Mes"><input className="field" type="month" value={form.period_month} onChange={(event) => setForm({ ...form, period_month: event.target.value })} required /></Field>
        <Field label="Descripción"><input className="field" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} required /></Field>
        <Field label="Monto (Q)"><input className="field" inputMode="decimal" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} required /></Field>
        <Field label="Notas"><input className="field" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></Field>
        <div className="md:col-span-2 space-y-3">
          <ErrorText>{error}</ErrorText>
          <button className="btn-primary" type="submit">Registrar gasto</button>
        </div>
      </form>
      <Table
        columns={[
          { key: 'month', header: 'Mes', render: (row) => monthLabel(row.period_month) },
          { key: 'cat', header: 'Categoría', render: (row) => row.category },
          { key: 'desc', header: 'Descripción', render: (row) => row.description },
          { key: 'amount', header: 'Monto', render: (row) => money(row.amount) },
          { key: 'del', header: '', render: (row) => <button type="button" className="btn-danger" onClick={async () => { await api.del(`/api/costs/${row.id}`); data.reload(); }}>Quitar</button> },
        ]}
        rows={data.data?.costs || []}
      />
    </Page>
  );
}
