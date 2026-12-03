import { useMemo, useState } from 'react';
import { ErrorText, Field, Page, Table } from '../components/ui';
import { api } from '../lib/api';
import { useFetch } from '../lib/useFetch';

const empty = { name: '', phone: '', email: '', nit: '', address: '', notes: '' };

export function Clientes({ notify }) {
  const clients = useFetch('/api/clients');
  const [term, setTerm] = useState('');
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');
  const visible = useMemo(() => {
    const q = term.trim().toLowerCase();
    return (clients.data || []).filter((client) => !q || [client.name, client.phone, client.nit, client.email].join(' ').toLowerCase().includes(q));
  }, [clients.data, term]);

  async function save(event) {
    event.preventDefault();
    setError('');
    try {
      await api.post('/api/clients', form);
      setForm(empty);
      clients.reload();
      notify('Cliente registrado.');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Page eyebrow="Comercial" title="Clientes" description="Cree clientes nuevos y encuéntrelos de inmediato con la búsqueda.">
      <input className="field" placeholder="Buscar por nombre, teléfono, NIT o correo" value={term} onChange={(event) => setTerm(event.target.value)} />
      <form className="card grid gap-4 md:grid-cols-2" onSubmit={save}>
        <Field label="Nombre"><input className="field" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></Field>
        <Field label="Teléfono"><input className="field" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></Field>
        <Field label="Correo"><input className="field" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></Field>
        <Field label="NIT"><input className="field" value={form.nit} onChange={(event) => setForm({ ...form, nit: event.target.value })} /></Field>
        <Field label="Dirección"><input className="field" value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} /></Field>
        <Field label="Notas"><input className="field" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></Field>
        <div className="md:col-span-2 space-y-3">
          <ErrorText>{error}</ErrorText>
          <button className="btn-primary" type="submit">Guardar cliente</button>
        </div>
      </form>
      <Table
        columns={[
          { key: 'name', header: 'Cliente', render: (row) => row.name },
          { key: 'phone', header: 'Teléfono', render: (row) => row.phone || '—' },
          { key: 'nit', header: 'NIT', render: (row) => row.nit || '—' },
          { key: 'email', header: 'Correo', render: (row) => row.email || '—' },
        ]}
        rows={visible}
      />
    </Page>
  );
}
