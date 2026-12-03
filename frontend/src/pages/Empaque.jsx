import { useState } from 'react';
import { ErrorText, Field, Page, Table } from '../components/ui';
import { api } from '../lib/api';
import { qty, toNumber } from '../lib/format';
import { useFetch } from '../lib/useFetch';

export function Empaque({ notify }) {
  const data = useFetch('/api/packaging');
  const [name, setName] = useState('');
  const [capacity, setCapacity] = useState('');
  const [error, setError] = useState('');

  async function save(event) {
    event.preventDefault();
    setError('');
    try {
      await api.post('/api/packaging', { name, capacity_lb: capacity });
      setName('');
      setCapacity('');
      data.reload();
      notify('Tipo de empaque agregado.');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Page eyebrow="Despacho" title="Empaquetamiento" description="Defina cómo sale el café: saco, bolsa o granel, con su capacidad en libras.">
      <form className="card grid gap-4 md:grid-cols-[1fr_180px_auto]" onSubmit={save}>
        <Field label="Nombre"><input className="field" value={name} onChange={(event) => setName(event.target.value)} required /></Field>
        <Field label="Capacidad (lb)"><input className="field" value={capacity} onChange={(event) => setCapacity(event.target.value)} /></Field>
        <div className="flex items-end"><button className="btn-primary" type="submit">Agregar</button></div>
        <div className="md:col-span-3"><ErrorText>{error}</ErrorText></div>
      </form>
      <Table
        columns={[
          { key: 'name', header: 'Empaque', render: (row) => row.name },
          { key: 'cap', header: 'Capacidad', render: (row) => row.capacity_lb ? `${qty(row.capacity_lb, 2)} lb` : 'Variable' },
          { key: 'state', header: 'Estado', render: (row) => (
            <button type="button" className="btn-ghost" onClick={async () => { await api.patch(`/api/packaging/${row.id}`, { active: !row.active }); data.reload(); }}>
              {row.active ? 'Activo' : 'Inactivo'}
            </button>
          ) },
        ]}
        rows={data.data || []}
      />
    </Page>
  );
}

export function packageWeight(packaging, packages) {
  const count = toNumber(packages);
  if (!packaging?.capacity_lb || !Number.isFinite(count)) return '';
  return String(Number(packaging.capacity_lb) * count);
}
