import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorText, Field, Page, Section, Table } from '../components/ui';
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

  const directory = clients.data || [];

  return (
    <Page eyebrow="Comercial" title="Clientes" description="Cree clientes nuevos y encuéntrelos de inmediato con la búsqueda.">
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Section title="Búsqueda" hint="Nombre, teléfono, NIT o correo.">
          <input className="field" placeholder="Buscar por nombre, teléfono, NIT o correo" value={term} onChange={(event) => setTerm(event.target.value)} />
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-canvas px-3 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Resultados</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-ink">{clients.loading ? '—' : visible.length}</p>
            </div>
            <div className="rounded-xl bg-canvas px-3 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Directorio</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-ink">{clients.loading ? '—' : directory.length}</p>
            </div>
          </div>
        </Section>
        <Section title="Alta de cliente" hint="Queda disponible para ingreso y órdenes de venta.">
          <form className="grid gap-4 md:grid-cols-2" onSubmit={save}>
            <Field label="Nombre"><input className="field" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></Field>
            <Field label="Teléfono"><input className="field" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></Field>
            <Field label="Correo"><input className="field" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></Field>
            <Field label="NIT"><input className="field" value={form.nit} onChange={(event) => setForm({ ...form, nit: event.target.value })} /></Field>
            <Field label="Dirección"><input className="field" value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} /></Field>
            <Field label="Notas"><input className="field" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></Field>
            <div className="space-y-3 md:col-span-2">
              <ErrorText>{error}</ErrorText>
              <button className="btn-primary" type="submit">Guardar cliente</button>
            </div>
          </form>
        </Section>
      </div>
      <Section title="Directorio" hint={clients.loading ? 'Cargando el directorio.' : term.trim() ? `${visible.length} coincidencias para la búsqueda.` : `${directory.length} clientes registrados.`}>
        <Table
          columns={[
            { key: 'name', header: 'Cliente', render: (row) => (
              <span className="block">
                <Link className="block font-medium text-ink underline decoration-gold/50 underline-offset-4 hover:text-pine" to={`/clientes/${row.id}`}>{row.name}</Link>
                {row.address && <span className="mt-0.5 block max-w-xs text-xs leading-5 text-muted">{row.address}</span>}
              </span>
            ) },
            { key: 'phone', header: 'Teléfono', render: (row) => row.phone || '—' },
            { key: 'nit', header: 'NIT', render: (row) => row.nit || '—' },
            { key: 'email', header: 'Correo', render: (row) => row.email || '—' },
          ]}
          rows={visible}
        />
      </Section>
    </Page>
  );
}
