import { useState } from 'react';
import { Badge, ErrorText, Field, Page, Table } from '../components/ui';
import { api } from '../lib/api';
import { useFetch } from '../lib/useFetch';

const ROLES = {
  administrador: 'Administrador',
  operador: 'Operador',
  calidad: 'Calidad',
  ventas: 'Ventas',
  contabilidad: 'Contabilidad',
};

export function Usuarios({ notify }) {
  const users = useFetch('/api/users');
  const [form, setForm] = useState({ full_name: '', username: '', password: '', role: 'operador' });
  const [error, setError] = useState('');
  const rows = users.data || [];

  async function save(event) {
    event.preventDefault();
    setError('');
    try {
      await api.post('/api/users', form);
      setForm({ full_name: '', username: '', password: '', role: 'operador' });
      users.reload();
      notify('Usuario creado.');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Page
      eyebrow="Acceso"
      title="Usuarios"
      description="El administrador ve todos los módulos. Los demás roles entran solo a su área, con su nombre de usuario."
    >
      <div className="space-y-10">
        <form className="card" onSubmit={save}>
          <div className="border-b border-edge pb-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">Alta</p>
            <h2 className="mt-2 text-lg font-semibold tracking-tight text-ink">Nuevo usuario</h2>
            <p className="mt-1 max-w-xl text-sm leading-6 text-muted">Entra con su nombre de usuario y contraseña.</p>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <Field label="Nombre">
              <input className="field" value={form.full_name} onChange={(event) => setForm({ ...form, full_name: event.target.value })} required />
            </Field>
            <Field label="Usuario" hint="Con este nombre entra al sistema. Letras, números, punto o guion bajo.">
              <input className="field" autoComplete="off" value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} required />
            </Field>
            <Field label="Contraseña" hint="Mínimo 8 caracteres.">
              <input className="field" type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required />
            </Field>
            <Field label="Rol">
              <select className="field" value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}>
                <option value="administrador">Administrador</option>
                <option value="operador">Operador</option>
                <option value="calidad">Calidad</option>
                <option value="ventas">Ventas</option>
                <option value="contabilidad">Contabilidad</option>
              </select>
            </Field>
          </div>
          <div className="mt-6 space-y-3 border-t border-edge pt-5">
            <ErrorText>{error}</ErrorText>
            <div className="flex justify-end">
              <button className="btn-primary" type="submit">Crear usuario</button>
            </div>
          </div>
        </form>

        <section>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">Listado</p>
              <h2 className="mt-2 text-lg font-semibold tracking-tight text-ink">Personas con acceso</h2>
            </div>
            {users.data && (
              <p className="text-sm tabular-nums text-muted">
                {rows.length} {rows.length === 1 ? 'usuario' : 'usuarios'}
              </p>
            )}
          </div>
          <Table
            columns={[
              { key: 'name', header: 'Nombre', render: (row) => row.full_name },
              { key: 'username', header: 'Usuario', render: (row) => <span className="font-medium text-ink">{row.username}</span> },
              { key: 'role', header: 'Rol', render: (row) => <Badge tone={row.role === 'administrador' ? 'gold' : 'neutral'}>{ROLES[row.role] || row.role}</Badge> },
              { key: 'state', header: 'Estado', render: (row) => (
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={row.active ? 'good' : 'neutral'}>{row.active ? 'Activo' : 'Inactivo'}</Badge>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={async () => { await api.patch(`/api/users/${row.id}`, { active: !row.active }); users.reload(); }}
                  >
                    {row.active ? 'Desactivar' : 'Activar'}
                  </button>
                </div>
              ) },
            ]}
            rows={rows}
          />
        </section>
      </div>
    </Page>
  );
}
