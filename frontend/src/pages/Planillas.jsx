import { useState } from 'react';
import { DownloadButtons, ErrorText, Field, Page, Table } from '../components/ui';
import { api, downloadFile } from '../lib/api';
import { money, monthLabel, qty, toNumber } from '../lib/format';
import { useFetch } from '../lib/useFetch';

const empty = { first_name: '', last_name: '', dpi: '', phone: '', base_salary: '' };

export function Planillas({ notify }) {
  const employees = useFetch('/api/employees');
  const settings = useFetch('/api/settings');
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const payroll = useFetch(`/api/payroll?month=${month}`);
  const [form, setForm] = useState(empty);
  const [extra, setExtra] = useState({ employee_id: '', overtime_hours: '', notes: '' });
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');

  async function saveEmployee(event) {
    event.preventDefault();
    setError('');
    try {
      await api.post('/api/employees', { ...form, base_salary: toNumber(form.base_salary) });
      setForm(empty);
      employees.reload();
      notify('Trabajador registrado.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function calculate(event) {
    event.preventDefault();
    setError('');
    try {
      const result = await api.post('/api/payroll/preview', { ...extra, period_month: month });
      setPreview(result);
    } catch (err) {
      setError(err.message);
    }
  }

  async function savePayroll() {
    await api.post('/api/payroll', { ...extra, period_month: month });
    setPreview(null);
    setExtra({ employee_id: '', overtime_hours: '', notes: '' });
    payroll.reload();
    notify('Planilla actualizada.');
  }

  const rate = settings.data ? `${(Number(settings.data.igss_laboral_rate) * 100).toFixed(3)} %` : '4.830 %';

  return (
    <Page
      eyebrow="Personal"
      title="Planillas"
      description={`El líquido suma el sueldo fijo y las horas extras, y descuenta el IGSS laboral (${rate}) sobre ese total. La hora extra usa el sueldo dividido entre las horas del mes, por el multiplicador configurado.`}
      actions={<DownloadButtons onPdf={() => downloadFile(`/api/exports/payroll?format=pdf&month=${month}`, 'planilla.pdf')} onExcel={() => downloadFile(`/api/exports/payroll?format=xlsx&month=${month}`, 'planilla.xlsx')} />}
    >
      <form className="card grid gap-4 md:grid-cols-2" onSubmit={saveEmployee}>
        <Field label="Nombre"><input className="field" value={form.first_name} onChange={(event) => setForm({ ...form, first_name: event.target.value })} required /></Field>
        <Field label="Apellidos"><input className="field" value={form.last_name} onChange={(event) => setForm({ ...form, last_name: event.target.value })} required /></Field>
        <Field label="DPI"><input className="field" value={form.dpi} onChange={(event) => setForm({ ...form, dpi: event.target.value })} required /></Field>
        <Field label="Teléfono"><input className="field" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></Field>
        <Field label="Sueldo fijo (Q)"><input className="field" value={form.base_salary} onChange={(event) => setForm({ ...form, base_salary: event.target.value })} required /></Field>
        <div className="md:col-span-2 space-y-3">
          <ErrorText>{error}</ErrorText>
          <button className="btn-primary" type="submit">Guardar trabajador</button>
        </div>
      </form>
      <form className="card grid gap-4 md:grid-cols-4" onSubmit={calculate}>
        <Field label="Mes"><input className="field" type="month" value={month} onChange={(event) => setMonth(event.target.value)} /></Field>
        <Field label="Trabajador">
          <select className="field" value={extra.employee_id} onChange={(event) => setExtra({ ...extra, employee_id: event.target.value })} required>
            <option value="">Seleccione</option>
            {(employees.data || []).filter((item) => item.active).map((item) => <option key={item.id} value={item.id}>{item.first_name} {item.last_name}</option>)}
          </select>
        </Field>
        <Field label="Horas extras"><input className="field" value={extra.overtime_hours} onChange={(event) => setExtra({ ...extra, overtime_hours: event.target.value })} required /></Field>
        <div className="flex items-end gap-2">
          <button className="btn-ghost" type="submit">Calcular</button>
          <button className="btn-primary" type="button" disabled={!preview} onClick={savePayroll}>Guardar</button>
        </div>
        {preview && (
          <div className="md:col-span-4 grid gap-3 rounded-xl border border-edge bg-canvas p-4 text-sm md:grid-cols-4">
            <p>Sueldo {money(preview.base_salary)}</p>
            <p>Horas extra {money(preview.overtimeAmount)}</p>
            <p>Devengado {money(preview.gross)}</p>
            <p>IGSS laboral {money(preview.igssLaboral)}</p>
            <p>IGSS patronal {money(preview.igssPatronal)}</p>
            <p className="text-xl font-semibold tracking-tight text-ink md:col-span-2">Líquido {money(preview.net)}</p>
          </div>
        )}
      </form>
      <Table
        columns={[
          { key: 'name', header: 'Trabajador', render: (row) => `${row.first_name} ${row.last_name}` },
          { key: 'dpi', header: 'DPI', render: (row) => row.dpi },
          { key: 'month', header: 'Mes', render: (row) => monthLabel(row.period_month) },
          { key: 'hours', header: 'Horas extra', render: (row) => qty(row.overtime_hours, 2) },
          { key: 'gross', header: 'Devengado', render: (row) => money(row.gross_amount) },
          { key: 'igss', header: 'IGSS', render: (row) => money(row.igss_laboral) },
          { key: 'net', header: 'Líquido', render: (row) => money(row.net_amount) },
        ]}
        rows={payroll.data || []}
      />
    </Page>
  );
}
