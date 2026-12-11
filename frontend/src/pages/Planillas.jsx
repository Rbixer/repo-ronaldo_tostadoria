import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DownloadButtons, ErrorText, Field, Page, Section, Table } from '../components/ui';
import { api, downloadFile } from '../lib/api';
import { money, monthLabel, qty, requiredNumber } from '../lib/format';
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
      await api.post('/api/employees', { ...form, base_salary: requiredNumber(form.base_salary, 'El sueldo fijo') });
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

  function changeExtra(patch) {
    setExtra((current) => ({ ...current, ...patch }));
    setPreview(null);
  }

  async function savePayroll() {
    if (!preview) return;
    setError('');
    try {
      await api.post('/api/payroll', { ...extra, period_month: month, overtime_hours: requiredNumber(extra.overtime_hours, 'Las horas extras') });
      setPreview(null);
      setExtra({ employee_id: '', overtime_hours: '', notes: '' });
      payroll.reload();
      notify('Planilla actualizada.');
    } catch (err) {
      setError(err.message);
    }
  }

  const rate = settings.data ? `${(Number(settings.data.igss_laboral_rate) * 100).toFixed(3)} %` : '4.830 %';
  const previewLines = preview ? [
    ['Sueldo', preview.base_salary],
    ['Horas extra', preview.overtimeAmount],
    ['Devengado', preview.gross],
    ['IGSS laboral', preview.igssLaboral],
    ['IGSS patronal', preview.igssPatronal],
  ] : [];

  return (
    <Page
      eyebrow="Personal"
      title="Planillas"
      description={`El líquido suma el sueldo fijo y las horas extras, y descuenta el IGSS laboral (${rate}) sobre ese total. La hora extra usa el sueldo dividido entre las horas del mes, por el multiplicador configurado.`}
      actions={<DownloadButtons onPdf={() => downloadFile(`/api/exports/payroll?format=pdf&month=${month}`, 'planilla.pdf')} onExcel={() => downloadFile(`/api/exports/payroll?format=xlsx&month=${month}`, 'planilla.xlsx')} />}
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Trabajador">
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={saveEmployee}>
            <Field label="Nombre"><input className="field" value={form.first_name} onChange={(event) => setForm({ ...form, first_name: event.target.value })} required /></Field>
            <Field label="Apellidos"><input className="field" value={form.last_name} onChange={(event) => setForm({ ...form, last_name: event.target.value })} required /></Field>
            <Field label="DPI"><input className="field tabular-nums" value={form.dpi} onChange={(event) => setForm({ ...form, dpi: event.target.value })} required /></Field>
            <Field label="Teléfono"><input className="field tabular-nums" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></Field>
            <Field label="Sueldo fijo (Q)" className="sm:col-span-2"><input className="field tabular-nums" value={form.base_salary} onChange={(event) => setForm({ ...form, base_salary: event.target.value })} required /></Field>
            <div className="sm:col-span-2">
              <button className="btn-primary" type="submit">Guardar trabajador</button>
            </div>
          </form>
          {(employees.data || []).length > 0 && (
            <ul className="mt-5 divide-y divide-[#efe4d2] border-t border-[#efe4d2]">
              {employees.data.map((person) => (
                <li key={person.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <Link className="font-medium text-ink underline decoration-gold/50 underline-offset-4 hover:text-pine" to={`/planillas/${person.id}`}>{person.first_name} {person.last_name}</Link>
                    <p className="mt-0.5 text-xs text-muted">{person.dpi}</p>
                  </div>
                  <span className="text-sm tabular-nums text-muted">{money(person.base_salary)}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section title="Horas extras">
          <form className="grid gap-4" onSubmit={calculate}>
            <Field label="Mes"><input className="field" type="month" value={month} onChange={(event) => { setMonth(event.target.value); setPreview(null); }} /></Field>
            <Field label="Trabajador">
              <select className="field" value={extra.employee_id} onChange={(event) => changeExtra({ employee_id: event.target.value })} required>
                <option value="">Seleccione</option>
                {(employees.data || []).filter((item) => item.active).map((item) => <option key={item.id} value={item.id}>{item.first_name} {item.last_name}</option>)}
              </select>
            </Field>
            <Field label="Horas extras"><input className="field tabular-nums" value={extra.overtime_hours} onChange={(event) => changeExtra({ overtime_hours: event.target.value })} required /></Field>
            <div className="flex flex-wrap gap-2">
              <button className="btn-ghost" type="submit">Calcular</button>
              <button className="btn-primary" type="button" disabled={!preview} onClick={savePayroll}>Guardar</button>
            </div>
          </form>
        </Section>
      </div>
      <ErrorText>{error}</ErrorText>
      {preview && (
        <article className="overflow-hidden rounded-2xl border border-pine bg-pine shadow-card">
          <div className="h-0.5 bg-gold" aria-hidden="true" />
          <div className="grid gap-6 p-6 md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] md:items-center md:p-8">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">Líquido a pagar</p>
              <p className="mt-3 text-5xl font-semibold tracking-tight text-canvas tabular-nums md:text-6xl">{money(preview.net)}</p>
              <p className="mt-3 text-sm text-canvas">{[preview.employee_name, month].filter(Boolean).join(' · ')}</p>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-4 rounded-xl bg-canvas p-4">
              {previewLines.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</dt>
                  <dd className="mt-1 text-sm font-semibold tabular-nums text-ink">{money(value)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </article>
      )}
      <Table
        columns={[
          { key: 'name', header: 'Trabajador', render: (row) => `${row.first_name} ${row.last_name}` },
          { key: 'dpi', header: 'DPI', render: (row) => row.dpi },
          { key: 'month', header: 'Mes', render: (row) => monthLabel(row.period_month) },
          { key: 'hours', header: 'Horas extra', render: (row) => qty(row.overtime_hours, 2) },
          { key: 'gross', header: 'Devengado', render: (row) => money(row.gross_amount) },
          { key: 'igss', header: 'IGSS', render: (row) => money(row.igss_laboral) },
          { key: 'net', header: 'Líquido', render: (row) => <span className="font-semibold tabular-nums text-pine">{money(row.net_amount)}</span> },
        ]}
        rows={payroll.data || []}
      />
    </Page>
  );
}
