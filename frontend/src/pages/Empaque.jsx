import { useState } from 'react';
import { ErrorText, Field, Page, Section, Table } from '../components/ui';
import { api } from '../lib/api';
import { optionalNumber, qty, toNumber } from '../lib/format';
import { useFetch } from '../lib/useFetch';

export function Empaque({ notify }) {
  const data = useFetch('/api/packaging');
  const [name, setName] = useState('');
  const [capacity, setCapacity] = useState('');
  const [error, setError] = useState('');
  const types = data.data || [];

  async function save(event) {
    event.preventDefault();
    setError('');
    try {
      await api.post('/api/packaging', { name, capacity_lb: optionalNumber(capacity, 'La capacidad') });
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
      <Section title="Nuevo tipo" hint="La capacidad en libras llena el peso de la orden. Si queda vacía, el peso se escribe en la línea.">
        <form className="grid gap-4 md:grid-cols-[1fr_180px_auto]" onSubmit={save}>
          <Field label="Nombre"><input className="field" value={name} onChange={(event) => setName(event.target.value)} required /></Field>
          <Field label="Capacidad (lb)"><input className="field" value={capacity} onChange={(event) => setCapacity(event.target.value)} /></Field>
          <div className="flex items-end"><button className="btn-primary" type="submit">Agregar</button></div>
          <div className="md:col-span-3"><ErrorText>{error}</ErrorText></div>
        </form>
      </Section>
      <Section title="Tipos de empaque" hint="Cada ficha es una forma de salida. El estado se cambia en el registro.">
        {data.loading ? (
          <p className="text-sm text-muted">Cargando tipos de empaque.</p>
        ) : types.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {types.map((row) => (
              <article key={row.id} className="relative overflow-hidden rounded-xl border border-edge bg-canvas px-4 py-4">
                <span className={`absolute inset-y-0 left-0 w-1 ${row.active ? 'bg-gold' : 'bg-edge'}`} aria-hidden="true" />
                <p className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${row.active ? 'text-gold' : 'text-muted'}`}>{row.active ? 'Activo' : 'Inactivo'}</p>
                <h3 className="mt-2 text-lg font-semibold tracking-tight text-ink">{row.name}</h3>
                <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Capacidad</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-ink">
                  {row.capacity_lb ? qty(row.capacity_lb, 2) : 'Variable'}
                  {row.capacity_lb ? <span className="ml-1 text-sm font-medium text-muted">lb</span> : null}
                </p>
              </article>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">Agregue el primer tipo para verlo en una ficha.</p>
        )}
      </Section>
      <Section title="Registro" hint="Active o desactive un tipo. Los inactivos no salen en la orden de venta.">
        <Table
          columns={[
            { key: 'name', header: 'Empaque', render: (row) => row.name },
            { key: 'cap', header: 'Capacidad', render: (row) => row.capacity_lb ? `${qty(row.capacity_lb, 2)} lb` : 'Variable' },
            { key: 'state', header: 'Estado', render: (row) => (
              <button
                type="button"
                className="btn-ghost"
                onClick={async () => {
                  const id = row.id;
                  const active = !row.active;
                  await api.patch(`/api/packaging/${id}`, { active });
                  data.reload();
                }}
              >
                {row.active ? 'Activo' : 'Inactivo'}
              </button>
            ) },
          ]}
          rows={types}
        />
      </Section>
    </Page>
  );
}

export function packageWeight(packaging, packages) {
  const count = toNumber(packages);
  if (!packaging?.capacity_lb || !Number.isFinite(count)) return '';
  return String(Number(packaging.capacity_lb) * count);
}
