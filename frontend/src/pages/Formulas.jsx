import { useState } from 'react';
import { Alert, Badge, DownloadButtons, ErrorText, Field, Page, Table, timeTone } from '../components/ui';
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
      <form className="card grid gap-4 md:grid-cols-2" onSubmit={save}>
        <Field label="Nombre de la fórmula"><input className="field" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></Field>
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
        <Field label="Descripción"><input className="field" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></Field>
        <Field label="Instrucción de proceso"><textarea className="field min-h-24" value={form.instructions} onChange={(event) => setForm({ ...form, instructions: event.target.value })} /></Field>
        <div className="md:col-span-2 space-y-3">
          <ErrorText>{error}</ErrorText>
          <button className="btn-primary" type="submit">Registrar fórmula</button>
        </div>
      </form>
      <Table
        columns={[
          { key: 'code', header: 'Código', render: (row) => row.code },
          { key: 'name', header: 'Fórmula', render: (row) => row.name },
          { key: 'client', header: 'Cliente', render: (row) => row.client_name || '—' },
          { key: 'limit', header: 'Límite', render: (row) => when(row.deadline_at) },
          { key: 'left', header: 'Horas', render: (row) => qty(row.hours_remaining, 1) },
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
    </Page>
  );
}
