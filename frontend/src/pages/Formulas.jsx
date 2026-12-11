import { useState } from 'react';
import { Alert, Badge, DownloadButtons, ErrorText, Field, Page, Section, Table, timeTone } from '../components/ui';
import { api, downloadFile } from '../lib/api';
import { qty, when } from '../lib/format';
import { useFetch } from '../lib/useFetch';

export function Formulas({ notify }) {
  const formulas = useFetch('/api/formulas');
  const intakes = useFetch('/api/intakes');
  const clients = useFetch('/api/clients');
  const settings = useFetch('/api/settings');
  const [form, setForm] = useState({ name: '', intake_id: '', client_id: '', description: '', instructions: '' });
  const [error, setError] = useState('');
  const hours = settings.data?.delivery_hours || 48;

  async function save(event) {
    event.preventDefault();
    setError('');
    try {
      await api.post('/api/formulas', {
        ...form,
        intake_id: form.intake_id || null,
        client_id: form.client_id || null,
      });
      setForm({ name: '', intake_id: '', client_id: '', description: '', instructions: '' });
      formulas.reload();
      notify('Fórmula registrada con límite de 48 horas.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function setStatus(row, status) {
    await api.patch(`/api/formulas/${row.id}`, { status });
    formulas.reload();
  }

  return (
    <Page
      eyebrow="Transformación"
      title="Tipo de fórmula"
      description="La orden de tueste queda comprometida con el cliente desde que se registra."
      actions={<DownloadButtons onPdf={() => downloadFile('/api/exports/formulas?format=pdf', 'formulas.pdf')} onExcel={() => downloadFile('/api/exports/formulas?format=xlsx', 'formulas.xlsx')} />}
    >
      <Alert>
        <strong>Tiempo máximo de entrega: {hours} horas.</strong> El pedido debe entregarse al cliente dentro de ese plazo. El sistema marca el límite automáticamente y avisa cuando está por vencer o vencido.
      </Alert>
      <form className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_280px]" onSubmit={save}>
        <div className="space-y-4">
          <Section title="Fórmula" hint="Nombre y descripción con los que queda registrada.">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Nombre de la fórmula"><input className="field" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></Field>
              <Field label="Descripción"><input className="field" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></Field>
            </div>
          </Section>
          <Section title="Vínculo" hint="El ingreso y el cliente pueden quedar vacíos.">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Ingreso vinculado">
                <select className="field" value={form.intake_id} onChange={(event) => setForm({ ...form, intake_id: event.target.value })}>
                  <option value="">Sin vínculo</option>
                  {(intakes.data || []).filter((item) => item.status === 'activo').map((item) => <option key={item.id} value={item.id}>{item.ticket_number} · {item.variety_name}</option>)}
                </select>
              </Field>
              <Field label="Cliente">
                <select className="field" value={form.client_id} onChange={(event) => setForm({ ...form, client_id: event.target.value })}>
                  <option value="">Sin cliente</option>
                  {(clients.data || []).filter((item) => item.active).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </Field>
            </div>
          </Section>
          <Section title="Instrucción de proceso" hint="Cómo debe ejecutarse esta orden.">
            <Field label="Instrucción de proceso"><textarea className="field min-h-28" value={form.instructions} onChange={(event) => setForm({ ...form, instructions: event.target.value })} /></Field>
          </Section>
        </div>
        <Section title="Plazo de entrega" hint="Empieza a contar al registrar la fórmula." className="lg:sticky lg:top-6">
          <div className="relative overflow-hidden rounded-xl bg-pine px-5 py-6 text-white">
            <span className="absolute inset-y-0 left-0 w-1 bg-gold" aria-hidden="true" />
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">Máximo</p>
            <p className="mt-3 text-5xl font-semibold tracking-tight tabular-nums">{hours}</p>
            <p className="mt-2 text-sm text-white/70">horas para entregar al cliente</p>
          </div>
          <div className="mt-4 space-y-3">
            <ErrorText>{error}</ErrorText>
            <button className="btn-primary w-full" type="submit">Registrar fórmula</button>
          </div>
        </Section>
      </form>
      <div className="space-y-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">Seguimiento</p>
          <h2 className="mt-1 text-sm font-semibold text-ink">Fórmulas registradas</h2>
        </div>
        <Table
          columns={[
            { key: 'code', header: 'Código', render: (row) => <span className="font-medium tracking-wide text-pine">{row.code}</span> },
            { key: 'name', header: 'Fórmula', render: (row) => <span className="font-medium text-ink">{row.name}</span> },
            { key: 'client', header: 'Cliente', render: (row) => row.client_name || '—' },
            { key: 'limit', header: 'Límite', render: (row) => <span className="tabular-nums text-muted">{when(row.deadline_at)}</span> },
            { key: 'left', header: 'Horas', render: (row) => <span className="tabular-nums">{qty(row.hours_remaining, 1)}</span> },
            { key: 'time', header: 'Plazo', render: (row) => <Badge tone={timeTone(row.time_status)}>{row.time_status.replaceAll('_', ' ')}</Badge> },
            { key: 'status', header: 'Estado', render: (row) => (
              <select className="field" value={row.status} onChange={(event) => setStatus(row, event.target.value)}>
                <option value="pendiente">Pendiente</option>
                <option value="en_proceso">En proceso</option>
                <option value="listo">Listo</option>
                <option value="entregado">Entregado</option>
              </select>
            ) },
          ]}
          rows={formulas.data || []}
        />
      </div>
    </Page>
  );
}
