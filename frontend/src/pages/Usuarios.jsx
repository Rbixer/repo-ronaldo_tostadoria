import { useState } from 'react';
import { ErrorText, Field, Page, Table } from '../components/ui';
import { api } from '../lib/api';
import { useFetch } from '../lib/useFetch';

export function Usuarios({ notify }) {
  const users = useFetch('/api/users');
  const [form, setForm] = useState({ full_name: '', username: '', password: '', role: 'operador' });
  const [error, setError] = useState('');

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
    <Page eyebrow="Acceso" title="Usuarios" description="El administrador ve todos los módulos. Los demás roles entran solo a su área.">
      <form className="card grid gap-4 md:grid-cols-2" onSubmit={save}>
        <Field label="Nombre"><input className="field" value={form.full_name} onChange={(event) => setForm({ ...form, full_name: event.target.value })} required /></Field>
        <Field label="Usuario" hint="Con este nombre entra al sistema. Letras, números, punto o guion bajo."><input className="field" autoComplete="off" value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} required /></Field>
        <Field label="Contraseña"><input className="field" type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required /></Field>
        <Field label="Rol">
          <select className="field" value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}>
            <option value="administrador">Administrador</option>
            <option value="operador">Operador</option>
            <option value="calidad">Calidad</option>
            <option value="ventas">Ventas</option>
            <option value="contabilidad">Contabilidad</option>
          </select>
        </Field>
        <div className="md:col-span-2 space-y-3">
          <ErrorText>{error}</ErrorText>
          <button className="btn-primary" type="submit">Crear usuario</button>
        </div>
      </form>
      <Table
        columns={[
          { key: 'name', header: 'Nombre', render: (row) => row.full_name },
          { key: 'username', header: 'Usuario', render: (row) => row.username },
          { key: 'role', header: 'Rol', render: (row) => row.role },
          { key: 'state', header: 'Estado', render: (row) => (
            <button type="button" className="btn-ghost" onClick={async () => { await api.patch(`/api/users/${row.id}`, { active: !row.active }); users.reload(); }}>{row.active ? 'Activo' : 'Inactivo'}</button>
          ) },
        ]}
        rows={users.data || []}
      />
    </Page>
  );
}
